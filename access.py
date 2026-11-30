"""Exact three-input, one-bit access experiment. Run with python3 access.py."""

from fractions import Fraction
from itertools import product

INPUTS = tuple(product((0, 1), repeat=3))


def recoverable_counts(code):
    """Correct answers per question using its best decoder for this code."""
    counts = []
    for question in range(3):
        correct = 0
        for message in (0, 1):
            targets = [bits[question] for bits, sent in zip(INPUTS, code)
                       if sent == message]
            ones = sum(targets)
            correct += max(ones, len(targets) - ones)
        counts.append(correct)
    return tuple(counts)


def accuracy(counts, reliability):
    # Relabel the cued channel as 0. The two others are equally likely.
    hits = reliability * counts[0] + (1 - reliability) * sum(counts[1:]) / 2
    return hits / len(INPUTS)


def flip_rates(code):
    table = dict(zip(INPUTS, code))
    rates = []
    for index in range(3):
        changed = 0
        for bits, sent in table.items():
            other = list(bits)
            other[index] ^= 1
            changed += table[tuple(other)] != sent
        rates.append(Fraction(changed, len(INPUTS)))
    return tuple(rates)


def main():
    focus = tuple(bits[0] for bits in INPUTS)
    broad = tuple(int(sum(bits) >= 2) for bits in INPUTS)
    all_counts = {recoverable_counts(code) for code in product((0, 1), repeat=8)}
    uniform = Fraction(1, 3)
    late = max(accuracy(counts, uniform) for counts in all_counts)
    print("cue reliability | carry cued bit | majority | optimal | late cue")
    for p in (uniform, Fraction(1, 2), Fraction(2, 3), Fraction(4, 5), Fraction(1)):
        focus_score = accuracy(recoverable_counts(focus), p)
        broad_score = accuracy(recoverable_counts(broad), p)
        optimum = max(accuracy(counts, p) for counts in all_counts)
        assert optimum == max(focus_score, broad_score)
        print(" | ".join(map(str, (p, focus_score, broad_score, optimum, late))))
    assert late == Fraction(3, 4)
    for name, code in (("focus", focus), ("majority", broad)):
        print(f"{name} input-flip rates:", ", ".join(map(str, flip_rates(code))))


if __name__ == "__main__":
    main()
