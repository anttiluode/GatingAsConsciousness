"""Paired probe of direct and indirect tuft inhibition. No external dependencies."""

from fractions import Fraction as F
from itertools import product

FAST = F(1, 4)
SLOW = F(1, 2)
DIRECT = F(1)
BLOCKED = F(1, 2)


def probe(t, *, pulse, direct=DIRECT, blocked=BLOCKED, fast=FAST, slow=SLOW):
    """A unit tuft probe delivered t ticks after a common conditioning event."""
    ndnf = slow ** t
    martinotti = 0
    if pulse:
        ndnf *= 1 - blocked
        martinotti = direct * fast ** t
    return 1 / (1 + martinotti + ndnf)


def effect(t, **parameters):
    return probe(t, pulse=True, **parameters) - probe(t, pulse=False, **parameters)


def main():
    print("tick | no pulse | pulse | difference | cut M->NDNF difference")
    for t in range(6):
        row = (t, probe(t, pulse=False), probe(t, pulse=True),
               effect(t), effect(t, blocked=0))
        print(" | ".join(map(str, row)))

    # The predicted sign follows from the difference in inhibitory drives.
    # Include equal and reversed lifetimes, missing edges, and exact ties.
    decays = (F(1, 4), F(1, 2), F(3, 4))
    gains = (F(0), F(1, 2), F(1))
    checked = 0
    for fast, slow, direct, blocked, t in product(decays, decays, gains, gains, range(8)):
        delta = effect(t, fast=fast, slow=slow, direct=direct, blocked=blocked)
        released = blocked * slow ** t - direct * fast ** t
        assert (delta > 0, delta < 0) == (released > 0, released < 0)
        checked += 1
    assert effect(0) < 0 and effect(1) == 0 and effect(2) > 0
    print(f"Verified {checked} parameter/time combinations.")


if __name__ == "__main__":
    main()
