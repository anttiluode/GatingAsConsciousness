"""Build a small insertion patch for the pinned Qwen ONNX. Requires onnx."""
import argparse
import base64
import hashlib
import json
import mmap
from pathlib import Path
from onnx import NodeProto, ValueInfoProto, TensorProto, helper

REV = "22942cb7d7ba4cc81bb4673549ca4d4614469b5e"
BASE = f"https://huggingface.co/onnx-community/Qwen2.5-0.5B-Instruct/resolve/{REV}"
SITE = Path(__file__).parent
ACT = "/model/layers.12/mlp/Mul_output_0"
DOWN = "/model/layers.12/mlp/down_proj/MatMul_Q4"


def varint(n):
    result = bytearray()
    while n >= 128:
        result.append(128 | (n & 127))
        n >>= 7
    result.append(n)
    return bytes(result)


def number(data, pos):
    value = shift = 0
    while True:
        b = data[pos]
        pos += 1
        value |= (b & 127) << shift
        if b < 128:
            return value, pos
        shift += 7


def fields(data, pos, stop):
    while pos < stop:
        start = pos
        tag, pos = number(data, pos)
        wire = tag & 7
        if wire == 2:
            size, pos = number(data, pos)
            end = pos + size
        elif wire == 0:
            _, end = number(data, pos)
        else:
            end = pos + {1: 8, 5: 4}[wire]
        if end > stop:
            raise ValueError("Incomplete ONNX protobuf")
        yield tag >> 3, start, pos, end
        pos = end


def field(tag, msg):
    raw = msg.SerializeToString()
    return varint(tag * 8 + 2) + varint(len(raw)) + raw


def build(data):
    _, graph_start, a, b = next(f for f in fields(data, 0, len(data)) if f[0] == 7)
    edits = []
    for tag, start, body, end in fields(data, a, b):
        if tag == 1:
            node = NodeProto.FromString(data[body:end])
            if node.name == DOWN:
                assert node.input[0] == ACT
                gate = helper.make_node("Mul", [ACT, "unit_gate"], ["surface_gated"], name="UnitFatigue")
                node.input[0] = "surface_gated"
                edits.append((start, end, field(1, gate) + field(1, node)))
        elif tag in (11, 12):
            v = ValueInfoProto.FromString(data[body:end])
            if v.name in ("past_key_values.0.key", "logits"):
                print(v.name, helper.printable_type(v.type))
    assert len(edits) == 1, "Unexpected graph or multiple injection points"
    def info(name):
        return helper.make_tensor_value_info(name, TensorProto.FLOAT, [1, "sequence_length", 4864])
    edits.append((b, b, field(11, info("unit_gate")) + field(12, info(ACT))))
    delta = sum(len(raw) - (end - start) for start, end, raw in edits)
    edits.insert(0, (graph_start, a, varint(58) + varint(b-a+delta)))
    return dict(url=BASE+"/onnx/model_q4.onnx", size=len(data), sha256=hashlib.sha256(data).hexdigest(),
                activation=ACT, edits=[dict(start=start,end=end,insert=base64.b64encode(raw).decode())
                                         for start,end,raw in edits])


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("model", type=Path)
    args = ap.parse_args()
    with args.model.open("rb") as f, mmap.mmap(f.fileno(), 0, access=mmap.ACCESS_READ) as data:
        (SITE/"patch.json").write_text(json.dumps(build(data), indent=2)+"\n")
