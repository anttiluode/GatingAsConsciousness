"""A symmetric ring field with a recoverable local change in gain."""
import sys

import numpy as np

SITES = 48
TICKS = 360
MIDPOINT = 160
SITES_ARRAY = np.arange(SITES)
PHASE = np.exp(2j * np.pi * SITES_ARRAY / SITES)


def distance(offset):
    return (offset + SITES / 2) % SITES - SITES / 2


def field(gain=0.8, cue=1, mode="local", lateral=True, mirror_trace=False, replay=None):
    offsets = distance(SITES_ARRAY[:, None] - SITES_ARRAY)
    weights = np.exp(-offsets**2 / 8) if lateral else np.eye(SITES)
    weights *= 3.2 / weights[0].sum()
    activity = np.exp(-distance(SITES_ARRAY)**2 / 8)
    trace = np.zeros(SITES)
    history = [activity.copy()]
    for tick in range(TICKS):
        if mirror_trace and tick == MIDPOINT:
            center = np.angle(activity @ PHASE) * SITES / (2 * np.pi)
            reflected = (round(2 * center) - SITES_ARRAY) % SITES
            trace = trace[reflected]
        drive = weights @ activity - 0.10 * activity.sum()
        if mode == "local":
            drive -= gain * trace
        elif mode == "global":
            drive -= gain * trace.mean()
        elif mode == "replay mean":
            drive -= gain * replay[tick]
        elif mode == "weaken veto":
            drive += gain * trace
        else:
            raise ValueError(mode)
        if tick < 8:
            drive += 0.1 * np.exp(-distance(SITES_ARRAY - 2 * cue)**2 / 4)
        trace = 0.96 * trace + 0.04 * activity
        activity = 0.7 * activity + 0.3 * np.clip(drive, 0, 1)
        history.append(activity)
    return np.array(history)


def centers(history):
    return np.unwrap(np.angle(history @ PHASE)) * SITES / (2 * np.pi)


def late_turns(history):
    late = history[80:]
    if late[-1].max() < 1e-6:
        return "silent"
    concentration = np.abs(late @ PHASE) / late.sum(axis=1)
    if concentration.min() < 0.8:
        return "diffuse"
    position = centers(late)
    return f"{(position[-1] - position[0]) / SITES:+.3f}"


def plot(runs, path):
    import matplotlib.pyplot as plt

    fig, axes = plt.subplots(3, 1, figsize=(8, 5.4), sharex=True, layout="constrained")
    for ax, name in zip(axes, ("no adaptation", "local adaptation", "mirror trace")):
        panel = np.roll(runs[name], SITES // 2, axis=1)
        ax.imshow(panel.T, origin="lower", aspect="auto", cmap="magma",
                  vmin=0, vmax=1, interpolation="nearest")
        ax.set_title(name.capitalize(), loc="left", fontsize=11)
        ax.set_ylabel("Ring site")
        ax.set_yticks([0, 24, 47], [-24, 0, 23])
    axes[-1].axvline(MIDPOINT, color="cyan", lw=1, ls="--")
    axes[-1].set_xlabel("Model tick")
    fig.savefig(path, dpi=130)
    plt.close(fig)


def main():
    runs = {
        "no adaptation": field(gain=0),
        "local adaptation": field(),
        "opposite cue": field(cue=-1),
        "global adaptation": field(mode="global"),
        "weaken veto": field(mode="weaken veto"),
        "no lateral excitation": field(lateral=False),
        "strong local adaptation": field(gain=1.25),
        "mirror trace": field(mirror_trace=True),
    }
    means = [0.0]
    for activity in runs["local adaptation"][:-1]:
        means.append(0.96 * means[-1] + 0.04 * activity.mean())
    runs["replay local mean"] = field(mode="replay mean", replay=means)
    for name, run in runs.items():
        print(f"{name:24} {late_turns(run)}")
    before = runs["local adaptation"]
    twin = runs["mirror trace"]
    np.testing.assert_array_equal(before[:MIDPOINT + 1], twin[:MIDPOINT + 1])
    np.testing.assert_allclose(before, runs["opposite cue"][:, -SITES_ARRAY], atol=1e-9)
    for name in ("local adaptation", "mirror trace"):
        position = centers(runs[name])
        laps = (position[-1] - position[MIDPOINT]) / SITES
        print(f"{name}, after tick {MIDPOINT}: {laps:+.3f} turns")
    if len(sys.argv) == 2:
        plot(runs, sys.argv[1])


if __name__ == "__main__":
    main()
