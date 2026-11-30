"""A discrete fatigue oscillator and an exactly scored two-source sampling task."""
from math import comb, pi
from cmath import exp
from random import Random


def schedule(gain, ticks, period=0, amplitude=0.15, initial=0):
    """Two competing choices. Tonic drive keeps one active. Ties preserve it."""
    current = initial
    fatigue = [0., 0.]
    out = []
    for t in range(ticks):
        drive = 0.0
        if period:
            drive = amplitude if t % period < period / 2 else -amplitude
        advantage = (1 if current == 0 else -1) + 2 * drive - gain * (fatigue[0] - fatigue[1])
        if advantage:
            current = int(advantage < 0)
        out.append(current)
        for i in (0, 1):
            fatigue[i] = .9 * fatigue[i] + .1 * (current == i)
    return out


def entries(path):
    return [t for t in range(1, len(path)) if path[t-1] == 1 and path[t] == 0]


def accuracy(n):
    # Optimal majority of n independent 75%-reliable reports; ties count half.
    strict_majority = sum(comb(n, k) * .75**k * .25**(n-k)
                          for k in range(n//2 + 1, n+1))
    tie = comb(n, n//2) * (.75 * .25)**(n//2) if n % 2 == 0 else 0.0
    return strict_majority + 0.5 * tie


def score(path, epoch):
    # Each epoch publishes one noisy bit per source. Rereading it gives the same bit.
    counts = [len({t // epoch for t, s in enumerate(path) if s == side}) for side in (0, 1)]
    a, b = map(accuracy, counts)
    return a*b + (1-a)*(1-b)  # correct parity if both source estimates agree in correctness


def main():
    print("gain | free period | 24-read parity accuracy (4-tick epochs)")
    for g in (0, 1, 1.25, 1.5, 2, 3, 5, 12):
        path = schedule(g, 1400)
        starts = [t for t in entries(path) if t > 400]
        free = (starts[-1]-starts[0]) / (len(starts)-1) if len(starts)>1 else None
        print(g, free, round(score(path[:24], 4), 5))
    rng = Random(19)
    for name,path in (("stay",[0]*24), ("one switch",[0]*12+[1]*12),
                      ("alternate",[0,1]*12), ("gain 5",schedule(5,24))):
        print(name, "static / four ticks / fresh", [round(score(path,e),5) for e in (24,4,1)])
        shuffled = path.copy()
        scores = []
        for _ in range(1000):
            rng.shuffle(shuffled)
            scores.append(score(shuffled,4))
        print("  mean after shuffling the same visits", round(sum(scores)/len(scores),5))
    print("drive period | returns per drive cycle | phase concentration (two initial sides)")
    for period in (12, 20, 24, 28, 32, 36, 40, 48):
        stats = []
        for initial in (0,1):
            starts = [t for t in entries(schedule(2, 140*period, period, initial=initial))
                      if t >= 40*period]
            phase = abs(sum(exp(2j*pi*(t%period)/period) for t in starts))/len(starts)
            stats.append((len(starts)/100, round(phase,3)))
        print(period, stats)


if __name__ == "__main__":
    main()
