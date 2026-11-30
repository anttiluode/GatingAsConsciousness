# What else gates the apical tuft?

Layer 1 is the outermost layer of the neocortex, just beneath the pia. A pyramidal cell whose body lies deeper can send an apical dendrite up into this layer, where it branches into a tuft. Martinotti axons reach this territory from below. Other interneurons live in layer 1 itself, and axons from distant regions bring signals to the same territory. These are several different places where a signal's influence can change. [Layer 1 anatomy and inputs](https://pmc.ncbi.nlm.nih.gov/articles/PMC11180419/)

| Where control acts | What researchers found | What that lets us ask |
| --- | --- | --- |
| On a neighboring tuft | A firing pyramidal cell can recruit a Martinotti cell that inhibits another pyramidal cell's apical dendrite. [Silberberg & Markram](https://pubmed.ncbi.nlm.nih.gov/17329212/) | Can activity in one population limit amplification in another? |
| On the cells that inhibit tufts | In mouse auditory cortex, NDNF interneurons produced prolonged distal dendritic inhibition. Martinotti cells also inhibited these interneurons. After conditioning, NDNF responses to the learned sound increased. [Abs et al.](https://pmc.ncbi.nlm.nih.gov/articles/PMC6226614/) | Can recruiting one inhibitory pathway reduce the later contribution of another? |
| Across neighboring columns | In mouse cortex, NDNF-expressing neurogliaform and canopy cells had distinct horizontal axon patterns and connectivity. Some neurogliaform arbors spanned several columns. [Schuman et al.](https://pmc.ncbi.nlm.nih.gov/articles/PMC6325270/) | How far sideways can a local change in inhibition reach? |
| On an individual tuft branch | In mouse visual cortex, stimulating feedback from higher visual area LM could drive a local calcium signal in a recipient V1 tuft branch. [Fişek et al.](https://www.nature.com/articles/s41586-023-06007-6) | Could one branch amplify an arriving association while a sister branch responds differently? |
| On another inhibitory cell, downstream | During auditory fear conditioning, cholinergic input recruited layer 1 interneurons that inhibited layer 2/3 parvalbumin cells, disinhibiting pyramidal cells. In superficial visual cortex, VIP cells can suppress somatostatin cells. The net state effect depends on sensory context. [Auditory circuit](https://www.nature.com/articles/nature10674) · [Visual circuit](https://pmc.ncbi.nlm.nih.gov/articles/PMC4041382/) · [Context dependence](https://pmc.ncbi.nlm.nih.gov/articles/PMC5030095/) | Which inhibitory cell is being inhibited, and where does its axon go? |
| At an incoming axon terminal | A mouse somatosensory-cortex preprint reports that presynaptic GABA-B activation suppressed cortical M1/S2 inputs more strongly than higher-order thalamic POm inputs. [Bonekamp et al., preprint](https://pubmed.ncbi.nlm.nih.gov/41659568/) | Could the same local state change the relative weight of two *sources* before their signals are summed? |

These observations come from different circuits and preparations. Joining all six into one anatomical wiring diagram would require evidence that they coexist with the proposed strengths and targets. For a closer precedent for modeling the interaction, Naumann and colleagues studied competition between somatostatin and NDNF inhibition and modeled how presynaptic control can redistribute dendritic inhibition across timescales. [Layer-specific control of inhibition](https://pmc.ncbi.nlm.nih.gov/articles/PMC11789034/)

## Experiment 2 · Does rejecting an input leave a trace for the next one?

In [Claude's thinker](https://github.com/anttiluode/GatingAsConsciousnessClaude/blob/c38654273c2a6fd59c27fff0f1bfb27559a800c3/gating/thinker.py), the unease rule widens the candidate pool every three steps without a new best similarity to the target. Here the two copies receive exactly the same later probe. We ask whether their response differs because their inhibitory state has a history.

Run `python3 layer1.py`. At tick zero, a common event recruits the slow NDNF-like pathway in both copies. Only one copy also receives a Martinotti-like pulse. This pulse adds direct inhibition and blocks a fraction of slow inhibition from being recruited. Each table row is a fresh paired trial with the probe at that delay. The readout is the fraction of a unit tuft input transmitted. Only the two inhibitory routes enter the simulation.

| Delay in model ticks | Probe without pulse | Probe with pulse | Pulse effect | Effect after cutting only the route to NDNF |
| --- | ---: | ---: | ---: | ---: |
| 0 | 0.500 | 0.400 | −0.100 | −0.167 |
| 1 | 0.667 | 0.667 | 0.000 | −0.095 |
| 2 | 0.800 | 0.842 | +0.042 | −0.038 |

**The tie at tick one is informative.** The two copies transmit the same input equally well, even though different pathways are carrying the inhibition. One tick later they transmit identical inputs differently. Cutting the route from Martinotti to NDNF removes the delayed advantage. A single time-varying gain can reproduce the intact output curve exactly. Observing that curve alone cannot identify the circuit. The selective cut supplies the distinguishing intervention.

### What determines the reversal?

The probe response is 1/(1 + total inhibition). Let the direct pulse have strength D and retain a fraction f each tick. Let it prevent B units of slow recruitment that would otherwise retain a fraction s each tick. At delay t, the pulse raises transmission precisely when the spared inhibition B·sᵗ exceeds the remaining direct inhibition D·fᵗ. With D > B > 0 and 0 < f < s < 1, early suppression eventually turns into a relative increase. Equal lifetimes keep the sign fixed. With B = 0 the pulse can only suppress or have zero effect.

The displayed run uses D = 1, B = 1/2, f = 1/4 and s = 1/2. The script also verifies the sign condition in 648 combinations including missing connections, equal lifetimes and reversed lifetimes. All arithmetic is exact. These are chosen dimensionless parameters; no trial in this model measures the biological timescale, a person's awareness or the benefit to solving a task.

For the original idea, this gives a precise meaning to “letting something pass.” A rejected candidate could disappear from the content of thought while the act of rejecting it changes how receptive the system is to the next input. The distinguishing observation would be a history-dependent response to the *same* later candidate, including on trials where the earlier visible outputs matched.
