# Gating as consciousness?

[Open the fatigue surface](https://anttiluode.github.io/GatingAsConsciousness/) to compare internal unit fatigue in three frozen Qwen decisions. [Experiment and results](surface/README.md)
[Chat with the fatigue gate](https://anttiluode.github.io/GatingAsConsciousness/chat/) to try open-ended replies and replay the same prompt with another setting.

[Open The Return Loop](https://anttiluode.github.io/GatingAsConsciousness/live/) to talk to the experiment, watch its decisions and compare its learned preferences with a neutral next-step policy. [How the live loop works](live/README.md)

A thought experiment about choosing what to let through. Suppose several possible thoughts are already active. An intention held a moment ago might change which one gets to shape the next moment. How could we tell whether that happened?

Two questions follow. One is about access. Which signals can affect later memory, reasoning or action? The other is about experience. Why does any of that activity feel like something? The experiment here measures access. The larger conjecture is that access becomes especially interesting when the admitted content can change how the *next* gate is set.

The [layer 1 circuit guide and second experiment](LAYER1.md) follow the Martinotti connection to neighboring interneurons, incoming axons and individual tuft branches. Run `python3 layer1.py` to test when a brief inhibitory pulse can make an identical later input count for more.

The [traveling-wave experiment](WAVE.md) gives adaptation a location. Reflecting only the hidden history reverses a moving patch while preserving its visible state at the moment of the intervention.

The [return and pace study](PULSE.md) holds the evidence budget fixed and tests the same next-word decision in pretrained Qwen when returning or switching is correct. A [feedback experiment](PULSE.md#what-can-actively-change-the-gain) then lets the reader’s own accumulated evidence adjust its fatigue gain.

## Experiment 1 · What survives one bit of memory?

Three independent fair bits stand for three candidate signals. A cue singles out one channel. Later, a question asks for the original bit on one channel. It asks about the cued channel with probability *p*, otherwise choosing equally between the other two. Cue identity is uniform and independent of the inputs. Only one bit of input-dependent state can survive until the question. All three inputs are available together at encoding. This is a small instance of a [biased random access code](https://arxiv.org/abs/2302.08494).

With an early cue the writer knows which channel was singled out before forming the memory. With a late cue only the reader receives that information, along with the actual question. Both conditions have the same memory budget. A reader unconstrained by memory could store all three bits and score 100% throughout.

Run `python3 access.py` with a standard Python 3 installation. Results are exact averages.

| Cue reliability | Store cued bit | Store majority | Best possible, early cue | Best possible, late cue |
| --- | --- | --- | --- | --- |
| 1/3 | 2/3 | 3/4 | 3/4 | 3/4 |
| 1/2 | 3/4 | 3/4 | 3/4 | 3/4 |
| 2/3 | 5/6 | 3/4 | 5/6 | 3/4 |
| 4/5 | 9/10 | 3/4 | 9/10 | 3/4 |
| 1 | 1 | 3/4 | 1 | 3/4 |

A focused writer preserves the cued bit perfectly and guesses correctly half the time on either other channel. Its score is (1 + p)/2. A broad writer stores the majority. Each individual bit agrees with the majority on six of the eight inputs, giving a score of 3/4 for any cue reliability.

**Why call these optima?** By symmetry we can label the cued channel as the first one. There are 256 binary encoders on eight possible inputs. For each encoder, the program counts the best possible answers for every question and stored bit. This optimizes over arbitrary decoders, including ones that interpret a stored bit differently depending on the question. Every encoder's score is linear in p since the optimal decoding on a given question is independent of how often it is asked. Checking the endpoints 1/3, 1/2 and 1 therefore proves the stated upper envelope throughout that range. A randomized strategy averages deterministic scores. With a late cue, the question is marginally uniform and the cue gives no extra information about the inputs once the question is known.

**An intervention reveals what the score hides.** At p = 1/2, both named strategies achieve the optimum. Repeat each encoding with exactly one input flipped and count changes to the stored bit. The focused writer changes on 100%, 0% and 0% of flips by channel. The majority writer changes on 50% for each channel. Identical accuracy permits quite different causal accounts of which signals had access.

## Why Martinotti cells came up

Experiments on cortical pyramidal cells identified a recurrent inhibitory pathway through Martinotti cells targeting apical dendrites. Activity in one pyramidal cell can recruit inhibition onto another. That gives a concrete interpretation to the idea that something already active can regulate how strongly a neighboring candidate is amplified. Extending this local circuit result to a person's decision to let a thought pass is a hypothesis. [Silberberg and Markram, 2007](https://doi.org/10.1016/j.neuron.2007.02.012)

There is also a distinction in timing. In human memory-suppression experiments people sometimes reported an unwanted memory intruding, and subsequent attempts to control retrieval were associated with fewer later intrusions. Something can reach awareness once and still lose its power to keep returning. [Benoit and colleagues, 2015](https://doi.org/10.1162/jocn_a_00696)

## The open experiment

The cue here comes from outside. A closer model of agency would let a standing goal persist while the current thought changes what can enter next. Give two copies of a system the same goal, current thought, candidate signals and computation budget. Swap only the gate state between them, then release both copies. Measure which candidates influence the next thought, how long any difference survives and whether it helps finish the original task. Compare with replaying gates from unrelated trials matched for timing and frequency. A transient change in the immediate report would support a weaker claim than a reproducible change in the subsequent train of thought.

Even success on that experiment would establish a form of control over access. Whether the controlled sequence is experienced remains an open question.
