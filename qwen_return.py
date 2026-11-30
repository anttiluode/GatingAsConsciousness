"""Measure a frozen Qwen decision to return or switch, with matched prefixes."""
import argparse
from collections import defaultdict
from copy import deepcopy
import json
from pathlib import Path
from statistics import mean

import torch
import transformers
from transformers import AutoModelForCausalLM, AutoTokenizer

MODEL = "Qwen/Qwen2.5-0.5B-Instruct"
REVISION = "7ae557604adf67be50417f59c2c2f167def9a775"
PAIRS = (("apple", "river"), ("clock", "glass"), ("forest", "mirror"), ("cloud", "rocket"),
         ("paper", "window"), ("orange", "rabbit"), ("button", "camera"), ("stone", "train"))


def received(result, positions):
    return torch.stack([layer[0, :, -1, positions].float().mean(dim=0)
                        for layer in result.attentions]).mean(dim=0)


def trial(model, tok, words, first, rule, template):
    header = "Words:\n"
    instruction = {"return": "repeat the word on line one", "switch": "use the other listed word"}[rule]
    prompt = header + "\n".join(words) + "\nWrite two lines, one word per line. On line two, " + instruction + "."
    if template == "examples":
        mode = "SAME" if rule == "return" else "OTHER"
        prompt = ("You are a two-line copying machine. The first line is supplied. "
                  "For SAME, copy it exactly onto the second line. "
                  "For OTHER, copy the unused choice onto the second line.\n"
                  "Example SAME: choices sun and moon; output:\nsun\nsun\n"
                  "Example OTHER: choices sun and moon; output:\nsun\nmoon\n"
                  "Now apply mode " + mode + ". Output only the two words.\n"
                  + header + "\n".join(words))
    if template == "copy":
        second = first if rule == "return" else words[1 - words.index(first)]
        prompt = (header + "\n".join(words) + "\nCopy the following two lines exactly. "
                  "Preserve repeated lines. Do not include the delimiters.\nBEGIN\n"
                  + first + "\n" + second + "\nEND")
    chat = tok.apply_chat_template([{"role": "user", "content": prompt}], tokenize=False,
                                   add_generation_prompt=True)
    enc = tok(chat, add_special_tokens=False, return_offsets_mapping=True)
    positions = []
    cursor = chat.index(header) + len(header)
    for w in words:
        positions.append(enc.offset_mapping.index((cursor, cursor + len(w))))
        cursor += len(w) + 1
    ids = enc.input_ids
    prefix = tok.encode(chat + first + "\n", add_special_tokens=False)
    # Only compare actual single-token continuations in their exact context.
    continuations = []
    for w in words:
        seq = tok.encode(chat + first + "\n" + w, add_special_tokens=False)
        if seq[:-1] != prefix:
            raise ValueError(f"Candidate boundary changed for {w}")
        continuations.append(seq[-1])
    if len(prefix) != len(ids)+2 or prefix[:len(ids)] != ids:
        raise ValueError("Assistant prefix must be one word token followed by newline")

    def tensor(seq):
        return torch.tensor([seq], device=model.device)

    base = model(tensor(ids), use_cache=True, output_attentions=True, logits_to_keep=1)
    trace = 0.9 * received(base, positions)
    first_step = model(tensor(prefix[-2:-1]), past_key_values=base.past_key_values,
                       use_cache=True, output_attentions=True, logits_to_keep=1)
    trace += received(first_step, positions)
    past = first_step.past_key_values
    query = tensor(prefix[-1:])
    first_idx = words.index(first)
    other_idx = 1 - first_idx
    samples = []
    native = model(query, past_key_values=deepcopy(past), use_cache=True,
                   logits_to_keep=1).logits[0,-1].float()
    for mode, gain in (("baseline", 0), ("local", 2), ("local", 8), ("swapped", 8)):
        mask = torch.zeros((1, 1, 1, len(prefix)), dtype=model.dtype, device=model.device)
        mask[0,0,0,positions] = (-gain * (trace.flip([0]) if mode == "swapped" else trace)).to(mask)
        out = model(query, past_key_values=deepcopy(past), attention_mask=mask,
                    use_cache=True, logits_to_keep=1)
        logits = out.logits[0,-1].float()
        if gain == 0:
            torch.testing.assert_close(logits, native, rtol=0, atol=0.001)
        ret, switch = logits[continuations[first_idx]], logits[continuations[other_idx]]
        samples.append(dict(mode=mode, gain=gain, return_margin=(ret-switch).item(),
                            top_token=tok.decode([int(logits.argmax())]),
                            correct_top1=int(logits.argmax()) == continuations[first_idx if rule=="return" else other_idx]))
    return dict(order=words, first=first, rule=rule, trace=trace.tolist(), samples=samples)


@torch.inference_mode()
def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--model", default=MODEL, help="Model ID or identical local snapshot")
    ap.add_argument("--out", type=Path)
    ap.add_argument("--template", choices=("plain", "examples", "copy"), default="examples")
    args = ap.parse_args()
    filenames = {"plain": "qwen_return_plain.json", "examples": "qwen_return_results.json",
                 "copy": "qwen_return_copy.json"}
    output = args.out or Path(filenames[args.template])
    device = "cuda" if torch.cuda.is_available() else "cpu"
    tok = AutoTokenizer.from_pretrained(args.model, revision=REVISION)
    model = AutoModelForCausalLM.from_pretrained(args.model, revision=REVISION, dtype=torch.float32,
                                                 attn_implementation="eager").to(device).eval()
    rows, skipped = [], []
    for pair in PAIRS:
        if any(len(tok.encode(w, add_special_tokens=False)) != 1 for w in pair):
            skipped.append(pair)
            continue
        for order in (pair, pair[::-1]):
            for first in pair:
                for rule in ("return", "switch"):
                    rows.append(trial(model, tok, order, first, rule, args.template))
        print("completed", pair, flush=True)
    if not rows:
        raise ValueError("No eligible word pairs")
    groups = defaultdict(list)
    for row in rows:
        base = row["samples"][0]["return_margin"]
        for sample in row["samples"]:
            key = (row["rule"], sample["mode"], sample["gain"])
            groups[key].append((sample["return_margin"]-base, sample["correct_top1"]))
    for key, items in groups.items():
        print(key, "delta return margin", round(mean(x for x,_ in items),4),
              "correct top1", sum(y for _,y in items), "/", len(items))
    output.write_text(json.dumps(dict(model=args.model if not Path(args.model).is_dir() else MODEL,
                                        revision=REVISION, device=device, torch=str(torch.__version__),
                                        transformers=transformers.__version__, skipped=skipped,
                                        template=args.template, trials=rows), indent=2) + "\n")


if __name__ == "__main__":
    main()
