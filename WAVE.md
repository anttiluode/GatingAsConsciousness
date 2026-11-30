# Can local fatigue steer a traveling wave?

Two ring fields have exactly the same visible activity at tick 160. Keep the first running. In the second, reflect only the history of recent activity around the activity-weighted circular center. The first field goes another **0.676 turns in its original direction**. The twin goes **0.674 turns the other way**. Neither receives another cue.

![Activity over time for a stationary bump, a traveling bump, and the twin with reflected adaptation.](wave.png)

Time runs left to right. Bright pixels mean higher activity. The top and bottom of each panel are neighbors on the ring. The cyan line marks the hidden-state intervention. It permutes existing trace values, preserving their mean, histogram, and strength. The full activity vector is identical in the two copies through the marked tick.

## What chooses?

Each of 48 sites excites its neighbors symmetrically. Competition limits the size of the active patch. A slow local trace accumulates where activity has been and reduces later drive there. Once the patch moves, recently occupied sites carry more adaptation than the sites ahead. That asymmetry can sustain a direction after the original cue ends. Reflecting the trace switches which flank is easier to recruit. No site reads out the location or chooses a destination during ordinary evolution.

The sign of adaptation matters. If the tiring population normally helps a site stay active, its fatigue can encourage departure. If the tiring population normally vetoes that same site, a weaker veto can make it easier for activity to stay. The positive-sign control below models the latter *net effect*. It does not simulate inhibitory neurons separately. The model tests how gain history acts in space; identifying which cell or synapse supplies that history would require other evidence.

## Same cue, different outcomes

Signed displacement is measured from ticks 80 to 360, long after the eight-tick cue ends. One turn is 48 sites. We unwrap the phase of the activity-weighted circular center only for reporting. A final peak below one millionth is scored silent; a normalized first circular moment below 0.8 in the measurement window is scored diffuse. This avoids attributing motion to the angle of a vanishing signal. Values below are rounded.

| Condition | Net turns |
| --- | ---: |
| Recurrent field with no adaptation | 0.000 |
| Local adaptation, cue on the positive flank | −0.947 |
| Same parameters, cue on the negative flank | +0.947 |
| Global adaptation driven by this run's own mean | +0.002 |
| Replay the traveling run's mean adaptation at every site, tick by tick | 0.000 |
| Recent activity weakens a local veto (reversed sign) | 0.000 |
| Remove lateral excitation, preserve total recurrent weight as self-excitation | 0.000 |
| Increase local adaptation from 0.80 to 1.25 | Silent |

In this parameter setting the sustained wave travels **away** from the initially cued flank. Reflection symmetry gives both directions the same standing. In an exactly symmetric field, symmetric initial conditions stay symmetric under exact arithmetic. A directional result from roundoff in a nominally symmetric run would be a numerical symmetry break.

## Reproduce

Run `python3 wave.py` with NumPy. To regenerate the figure, run `python3 wave.py wave.png` with Matplotlib installed. There is no random number generator. The script checks the full mirrored-cue trajectories and the exact common history of the intervention twins.

The starting bump is Gaussian. Lateral excitation uses a circular Gaussian of width 2 and total weight 3.2. Each update subtracts 0.10 times total field activity, applies the local adaptation term, then clips the drive to [0, 1]. Activity moves 30% toward that result each tick. The trace retains 96% of its previous value and adds 4% of the previous activity. At the intervention the reflection axis is rounded to the nearest half-site so trace values are permuted without interpolation. The gains shown were explored to exhibit movement, pinning, and extinction. They are dimensionless demonstration settings. The ring itself supplies cyclic connectivity.

## Cortex, the mouse, and the months

- Adaptation-driven waves already have a mathematical literature. Neural-field models can support stationary bumps, oscillations and traveling activity, depending on their parameters. [Coombes and Owen](https://pubmed.ncbi.nlm.nih.gov/15904116/)
- In awake marmoset visual cortex, where and when a spontaneous wave arrived predicted both the neural response to a faint target and whether the animal detected it. This gives a measurable meaning to a moving window of receptivity. [Davis et al.](https://www.nature.com/articles/s41586-020-2802-y)
- In mouse medial entorhinal cortex, populations cycled through sequences over tens of seconds to minutes while animals ran on a wheel in darkness. Their order was visible in population activity without a corresponding orderly sweep across anatomical positions. [Gonzalo Cogno et al.](https://www.nature.com/articles/s41586-023-06864-1)
- Circular representations of months in language models describe geometry across activations for different inputs. To demonstrate autonomous circulation, one would also have to show the internal state advancing around that geometry with time. [Engels et al.](https://openreview.net/pdf?id=d63a4AM4hb)

[Claude's E3](https://github.com/anttiluode/GatingAsConsciousnessClaude#readme) found little behavioral advantage from the timing of a single shared gain. Here even an exact replay of the traveling field's mean gain loses the motion when that history is distributed uniformly. The tasks and readouts differ. This experiment isolates a spatial mechanism; whether a thinker can use it to reach a useful idea is still open.
