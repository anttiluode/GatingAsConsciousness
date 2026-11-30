"""Does a reader's own evidence usefully control the fatigue gain? Standard library."""
from math import sqrt
from random import Random
from statistics import mean, stdev

READS = 24
GAINS = (0, 1.25, 1.5, 2, 3, 5, 8, 12, 24)


def make_trials(seed, n, epoch):
    rng = Random(seed)
    trials = []
    for _ in range(n):
        truth = [rng.choice((-1, 1)) for _ in range(2)]
        reports = [[bit if rng.random() < .75 else -bit
                    for _ in range((READS + epoch - 1) // epoch)] for bit in truth]
        trials.append((reports, truth[0] * truth[1]))
    return trials


def read(trial, epoch, mode, high, replay=None):
    reports, answer = trial
    side = 0
    trace_difference = 0.
    votes = [0, 0]
    last_epoch = [-1, -1]
    gains = []
    for t in range(READS):
        gap = abs(votes[side]) - abs(votes[1-side])
        gain = high
        if mode == "feedback":
            gain = high if gap > 0 else 0
        elif mode == "replay":
            gain = replay[t]
        gains.append(gain)
        if mode == "alternate":
            side = t % 2
        elif mode == "read uncertain":
            if gap > 0:
                side = 1-side
        else:
            advantage = (1 if side == 0 else -1) - gain * trace_difference
            if advantage:
                side = int(advantage < 0)
        e = t // epoch
        if last_epoch[side] != e:
            votes[side] += reports[side][e]
            last_epoch[side] = e
        trace_difference = .9 * trace_difference + .1 * (1 if side == 0 else -1)
    decision = votes[0] * votes[1]
    score = .5 if decision == 0 else float(decision * answer > 0)
    return score, gains


def run(epoch):
    train = make_trials(413, 1024, epoch)
    test = make_trials(709, 8192, epoch)
    gains = {}
    for mode in ("fixed", "feedback"):
        gains[mode] = max(GAINS, key=lambda g: sum(read(trial, epoch, mode, g)[0] for trial in train))
    outcomes = {}
    for mode in ("fixed", "feedback", "alternate", "read uncertain"):
        results = [read(trial, epoch, mode, gains.get(mode, 0)) for trial in test]
        outcomes[mode] = [x[0] for x in results]
        if mode == "feedback":
            schedules = [x[1] for x in results]
    # Rotate complete schedules. Each phase and each gain occurs exactly as often.
    outcomes["yoked"] = [read(trial, epoch, "replay", 0, schedules[i-1])[0]
                          for i, trial in enumerate(test)]
    print("ticks per update", epoch, "selected gains", gains)
    for mode, scores in outcomes.items():
        diff = [s-f for s,f in zip(scores, outcomes["fixed"])]
        spread = 1.96 * stdev(diff) / sqrt(len(diff))
        print(f"{mode:16} {100*mean(scores):.2f}%   vs fixed {100*mean(diff):+.2f} +/- {100*spread:.2f} pp")


if __name__ == "__main__":
    for epoch in (1, 4):
        run(epoch)
