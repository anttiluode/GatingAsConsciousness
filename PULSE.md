# When is a return useful?

A list checker treats every repeated answer as an error. That is the right contract for an “exactly once” list. A thinker that goes back to a source might instead find new evidence. We tested that possibility at a fixed budget, then asked a pretrained transformer to make a single decision where returning can be correct.

## A fixed setting can set the pace

Two competing options share one gain G. On each tick the current option gets a persistence bonus of 1; each option pays G times its own recent activity. The winning option is active on the next tick. Each trace retains 90% of its previous value and adds 0.1 for a visit. Both receive the same tonic support, so exactly one is active. This discrete winner rule models competition and adaptation. A tie keeps the current choice. We initialize on A.

| G | Ticks from entering A to entering A again, after settling |
| ---: | ---: |
| 0 or 1 | Stays on A |
| 1.25 | 42 |
| 2 | 22 |
| 3 | 14 |
| 5 | 10 |
| 12 | 4 |

An optional external square wave alternately favors the two options by 0.15 each. With G fixed at 2, it entrains the otherwise 22-tick oscillator at drive periods of 20, 24 and 28 ticks. At each of those periods, entries into A occur once per external cycle at a fixed phase for 100 measured cycles after 40 cycles of warmup, from either initial side. At periods 12 and 32 neither criterion holds. This illustrates a mathematical possibility for coupling. The ticks have no conversion to seconds and the drive is synthetic.

## The same 24 reads

Two sources each conceal a fair bit. The question asks whether their bits differ. Each source publishes a noisy report that is correct with probability 0.75. Reports from different sources or different time windows are independent conditional on the bits. Rereading within the same window retrieves the identical report. Only the chosen source is visible on each tick. The reader retains all distinct observations, knows the update schedule, and uses majority per source, breaking ties fairly. Guessing parity from the two estimates is Bayes optimal here. The schedule has no access to the answers.

| Schedule | Reports stay fixed throughout | Fresh report every 4 ticks | Fresh report every tick |
| --- | ---: | ---: | ---: |
| Stay on A | 50.00% | 50.00% | 50.00% |
| 12 reads of A, then 12 of B | 62.50% | 73.63% | 93.37% |
| Alternate A and B on every read | 62.50% | 81.44% | 93.37% |
| Fatigue oscillator, G = 5 | 62.50% | 81.44% | 94.30% |

These are exact expected accuracies under the specified noise, computed from two binomial distributions. In four-tick windows the fixed block sees three independent reports per source. Alternation sees six per source. G = 5 sees five per source. With fair tie-breaking, moving from five reports to six leaves expected majority accuracy unchanged. In the fresh-every-tick column the oscillator's small advantage reflects odd sample counts and the same tie arithmetic. Across 1,000 shuffles of its 24 visits, preserving the visit counts, the G = 5 schedule averages 81.32% in four-tick windows. Many irregular schedules work too.

The result establishes a benefit to distributing reads across independent updates. Fixed alternation matched the oscillator on the four-tick task. These data give no reason to prefer an endogenous rhythm over an equally useful sampling schedule. Run `python pulse.py` to reproduce the tables and locking controls with the Python standard library.

## One decision in pretrained Qwen

We ran Qwen2.5-0.5B-Instruct on CPU in float32. Each trial offers two single-token words. The instruction says to repeat the first emitted word or switch to the other one. We supply the first word and its trailing newline, then measure the next-token scores. Eight word pairs × two list orders × two possible first words give 32 cases per instruction. Replaying a case at a different gain preserves the instruction, all tokens and the full preceding KV cache. Across rules, the instruction necessarily changes.

The local trace for each listed word is the attention it received from the final prompt position (weight 0.9) plus the attention it received while processing the supplied first word (weight 1), averaged over heads and layers. At the final newline query only, subtract G times each trace from attention scores to the corresponding two list positions in every layer and head. The emitted word and instructions remain accessible. The swapped control exchanges the two trace values. It preserves total suppression. Native eager attention and an explicit zero mask are checked against each other across the entire vocabulary on every case (absolute tolerance 0.001).

The **return margin** is the logit of the just-written word minus the logit of the other listed word. A negative change is a shift toward switching. Top-1 accuracy considers every vocabulary token. These frozen-endpoint interventions measure the immediate influence of past attention to the source words. They differ from a full-list generation run that also changes earlier decisions and their histories.

### The first wording exposed a floor effect

The plain instruction produced 0/32 correct returns and 32/32 correct switches at baseline. At G = 8 the mean change in return margin was −0.835 on return instructions and −0.844 on switch instructions. Swapping the trace values reduced those shifts to −0.212 and −0.064. The plain prompt showed that the intervention could push scores even where the greedy answer stayed fixed. It gave no opportunity to disrupt an already-correct return.

We then added one example of SAME and one of OTHER, retained all eight test pairs and all interventions, and reran both rules. This is an exploratory change prompted by the floor effect. The fixed demonstration order and wording limit generalization. The two runs are archived separately.

The demonstrations left baseline accuracy at 0/32 on SAME and 32/32 on OTHER. G = 8 shifted the return margin by −0.872 and −1.048 respectively, with no changes in the overall correct counts. With the two traces swapped those shifts were −0.078 and −0.239. This supports a location-sensitive change in scores on average. Both templates leave the behavioral question about productive returns unresolved.

### A literal-copy control

After the second floor effect we supplied the exact two-line target after the original two-word list. The second line can repeat or switch; its correct identity is now explicitly visible in a separate, unpenalized position. This is a positive control for the ability to produce a repeated word under this output format. It also provides a route around an intervention that acts only on the two original list positions. It changes the cognitive demand of the task.

The explicit target brought baseline full-vocabulary accuracy to 28/32 on repeats and 31/32 on switches. At G = 8 it rose to 29/32 on repeats and stayed at 31/32 on switches. The return margin increased on all 32 copy-repeat cases (mean +0.544) and decreased on 28/32 copy-switch cases (mean −0.267). Swapping the traces increased the repeat margin even more (+1.043, 30/32 correct). De-emphasizing source positions can favor a repeat here. The swapped control and explicit answer make a claim about learned fatigue-specific control unwarranted. No gain in these Qwen runs was chosen by Qwen.

### Reproduce the frozen probe

The run used torch 2.9.1+cpu and transformers 4.57.6, with the checkpoint revision pinned in the script. It also runs on CUDA when available. From this directory:

```bash
python qwen_return.py --template plain --out qwen_return_plain.json
python qwen_return.py --template examples --out qwen_return_results.json
python qwen_return.py --template copy --out qwen_return_copy.json
```

The [plain trials](qwen_return_plain.json), [example-based trials](qwen_return_results.json) and [copy controls](qwen_return_copy.json) retain the instruction, word order, forced first word, attention traces, both-candidate logit margin and full-vocabulary prediction for each setting. [Probe code](qwen_return.py)

## What can actively change the gain?

We gave the oscillator access to one quantity the reader itself produces. Each source has a running vote tally from the distinct reports observed there. A tally of +5 or −5 is more decisive than +1 or −1. Before each read, compare the absolute tallies. If the current source is more settled than the other one, raise fatigue gain to the selected high value. Otherwise set it to zero. The next observation changes the tallies, which can change the next gain. Ground truth is available only for scoring and for tuning on separate trials.

Every policy gets 24 reads. Fixed and feedback each select their gain from the same nine values on 1,024 calibration trials per update regime. They then see 8,192 fresh, paired trials per regime. An additional control rotates entire feedback schedules among test trials, preserving the gain distribution at every tick while breaking its link to the reader’s evidence. A direct uncertainty sampler can switch immediately to the source with the less decisive tally without maintaining fatigue. Fair ties in the final parity decision receive half credit.

| Reader | Fresh evidence each tick | Fresh evidence every four ticks |
| --- | ---: | ---: |
| Calibration-selected fixed gain | 94.48% | 81.22% |
| Evidence controls fatigue gain | 96.90% | 78.52% |
| Same gain schedules replayed on other trials | 93.30% | 73.97% |
| Directly read the less certain source | 97.08% | 78.52% |

Relative to fixed gain, the paired difference was +2.42 percentage points (approximate 95% interval +1.90 to +2.94) with fresh reports and −2.70 points (−3.10 to −2.30) with four-tick updates. The vote tally knows whether evidence is conflicting. It does not tell the gate when a fresh report will be available. Spending another tick at an uncertain source is useful when it can supply an independent observation; a stale read can waste that tick. The direct sampler shows how much of this result can be obtained with ordinary evidence allocation. The controller was written by us. Its *settings during a trial* come from the observations it chose to make.

Run `python feedback.py` for both regimes, calibration and controls. These results establish closed-loop control in the two-source reader. The frozen Qwen probe above establishes a causal intervention at one decision. A learned transformer layer that brings those properties together remains untested. [Adaptive Computation Time](https://arxiv.org/abs/1603.08983) is a precedent for learning when to spend an additional step.
