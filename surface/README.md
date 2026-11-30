# The fatigue surface

[Open the experiment](https://anttiluode.github.io/GatingAsConsciousness/). [Talk to the original Return Loop](https://anttiluode.github.io/GatingAsConsciousness/live/).

The landing page opens with measured Qwen2.5-0.5B-Instruct q4 CPU results. Select a case to inspect it. **Run this decision** downloads the pinned 786 MB ONNX file, inserts the gate in browser memory, and runs the same protocol locally. The slider selects the gain for the next local run. A partial live summary counts only completed local trials at that gain.

## Intervention

The model input is a teacher-forced, chat-formatted repeat/switch prompt. On the neutral prefill, read every token's SwiGLU product at block index 12, immediately before its down projection. For each unit, accumulate F ← 0.9 F + 0.1 |activation| from zero. Divide the final trace by the mean across all units. Bin units by mean absolute activation across the prefix (64 units per bin). Shuffle trace assignments within each bin with the same seeded Fisher–Yates permutation procedure. The shuffled twin preserves the multiset of fatigue values. Applied suppression energy need not match exactly because the current activations can differ between units.

At the final newline, pass identical cache tensors to three decodes. Apply unit gain 1, exp(−G F), or exp(−G F_shuffled). All 4,864 channels participate. The plot samples every 76th channel. Unit index has no anatomical or spatial interpretation. This is a one-decision causal probe. It does not train the weights or apply fatigue throughout the prefix.

## Reference run

Four word pairs unused in the earlier return study × two list orders × two supplied first words × two instructions yield 32 decisions. The unit-history rule and G = 1 are fixed across cases. All three arms scored 0/16 full-vocabulary top-1 on repeat and 16/16 on switch. Own minus shuffled mean correct-vs-alternative log odds were +0.044 nats on repeat and −0.116 nats on switch. Four counterbalanced word pairs only support a descriptive result.

Stock, unmodified full-prefix CPU logits were checked against the patched neutral cached decode on the first repeat and switch prompts (same argmax and candidate margin within 0.005 nats). The checked scores and all trial results are in reference.json. Browser backends can differ numerically.

## Reproduce

Use Node 22+ and the model URL in patch.json. Save the ONNX as model_q4.onnx outside the repository, then run from this directory:

```sh
npm install --no-save --package-lock=false onnxruntime-node@1.24.3
node reference.mjs /path/to/model_q4.onnx
```

The script verifies the model SHA-256 before it applies the patch. To rebuild the patch manifest, run `python build_patch.py /path/to/model_q4.onnx` with the onnx package installed. To rebuild the fixed token IDs, run `python build_cases.py /path/to/tokenizer.json` with the tokenizers package and the tokenizer from the same model revision. The builder verifies both candidate completions are single tokens at each boundary. Serve the repository root over localhost or HTTPS to use the page.

## Open-ended surface chat

[Surface chat](https://anttiluode.github.io/GatingAsConsciousness/chat/) reuses the instrumented model for multi-turn, greedy generation. Each turn prefills the visible conversation neutrally. The final prompt token and every subsequent answer decision receive the selected gate. Fatigue updates from absolute post-gate contributions. For the shuffled condition the donor permutation is fixed from the neutral prefix for that reply. Replaying the last message holds the prompt fixed while allowing a different setting. Later generated tokens condition on each reply’s own continuation. The mean-gain plot summarizes the applied channel multipliers per emitted token.
