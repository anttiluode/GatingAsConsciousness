"""Build counterbalanced single-token decisions using the pinned Qwen tokenizer.json."""
import json
import sys
from pathlib import Path
from tokenizers import Tokenizer

tokenizer = Tokenizer.from_file(sys.argv[1])
def ids(text):
    return tokenizer.encode(text, add_special_tokens=False).ids

cases = []
for pair in [('salt','wind'), ('book','door'), ('lake','bird'), ('fish','snow')]:
    for order in [pair, pair[::-1]]:
        for first in pair:
            for rule in ['repeat', 'switch']:
                other = next(word for word in pair if word != first)
                instruction = 'repeat the first word' if rule == 'repeat' else 'use the other listed word'
                prompt = f"Words:\n{order[0]}\n{order[1]}\nWrite two lines, one word per line. On line two, {instruction}."
                prefix = ("<|im_start|>system\nYou are Qwen, created by Alibaba Cloud. You are a helpful assistant.<|im_end|>\n"
                          f"<|im_start|>user\n{prompt}<|im_end|>\n<|im_start|>assistant\n{first}\n")
                seq = ids(prefix)
                assert seq[-1:] == ids('\n')
                for word in pair:
                    assert len(ids(word)) == 1 and ids(prefix+word) == seq + ids(word)
                cases.append(dict(order=order, first=first, rule=rule, other=other, prompt=prompt, ids=seq,
                                  target=ids(first if rule=='repeat' else other)[0],
                                  alternative=ids(other if rule=='repeat' else first)[0]))
Path(__file__).with_name('cases.json').write_text(json.dumps(cases,separators=(',',':'))+'\n')
