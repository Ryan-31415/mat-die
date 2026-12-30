# Opponent forecast candidate

The opponent forecast runs in the shared difficulty controller after an observation reaches the reaction queue. Prediction uses the perceived world and bounded observation history. It adds no random draws and does not receive future inputs, hidden engine state, or diagnostic labels.

The candidate exposes movement branches and remaining probability mass, sampled position bounds, landing time, movement phase, and ability readiness and activation probabilities. The position bounds cover the sampled branches. The representative point is a weighted estimate, while the primary path and landing distribution describe individual simulations. Ability readiness is separate from the probability of using an ability. Per-frame results are shared by movement and combat evaluation. Immediate threats still use the existing short-term policy. The first tick uses D targeting. The movement evaluator uses confidence-weighted
short-term positions when scoring offensive opportunities, tapering to zero by
600 ms. Actual attack and skill contact checks and baseline incoming danger
use the original target path. Forecast branches can still add line risk, and
attack readiness still affects ability value.

The candidate is enabled explicitly by the benchmark while acceptance is pending. The default game settings continue to use the D policy.

## Development checks

Use Node.js 22 and extract the immutable baseline before running the comparison.

```sh
mkdir -p node_modules/.cache/mat-die-d benchmark-results
git archive 91e5b105 | tar -x -C node_modules/.cache/mat-die-d
npm run bench:forecast -- --baseline node_modules/.cache/mat-die-d --games 8 --out benchmark-results/e-forecast
node src/engine/ai-tactical-benchmark.mjs --baseline node_modules/.cache/mat-die-d --opponent-forecast --smoke --workers 1 --skip-cost --out benchmark-results/e-tactical
npm test -- src/ai/prediction/opponentForecast.test.ts
```

The fixed-input runner scores all predictors on the same observations and
later positions from D-versus-D matches. At **600, 1,200 and 2,000 ms**, the
primary reference is the opponent's observed position held fixed on both axes.
At 100 and 300 ms it is D. In each horizon's `comparison`, negative mean and
P95 deltas favor E. The paired mean interval resamples whole seat-swapped
blocks and weights each block equally. The pooled mean and P95 weight each
observation equally. The original horizon-level `pairedMeanDelta95` remains
the comparison with D at all horizons.

The runner also scores the continuation path separately. It reports sampled
bounds and a probability-weighted energy score in pixels. The latter equals
the expected distance to the outcome minus half the expected distance between
two independent draws from the predicted distribution. Lower is better.
These diagnostics describe the forecast separately from live policy results.

An early eight-game run gave the following mean distance errors in pixels. The run preceded the final harness changes for seat pairing and confidence intervals.

| Horizon | D | Physical representative |
| --- | ---: | ---: |
| 100 ms | 30.61 | 26.29 |
| 300 ms | 93.02 | 90.76 |
| 600 ms | 143.76 | 187.37 |
| 1,200 ms | 202.83 | 292.08 |
| 2,000 ms | 259.15 | 328.83 |

This run does not establish acceptance. Long-horizon position quality, the remaining offline probability and landing metrics, two independent final seed sets, and the cost and memory gates still require validation.

A later seat-swapped smoke block (seed 185903627) measured 32.01 → 36.71 px at 100 ms and 390.22 → 422.70 px at 2,000 ms. This block has no independent block interval. The observation confirms that the earlier short-horizon gain is insufficient evidence for adoption.

The enabled candidate's eight-game tactical smoke run (seed 52816437) scored 50% in four head-to-head nonmirror games. Non-strategic stalemate time fell from 25.63% to 22.24% in the self-play comparison. All self-play matches reached the time limit. The schedule has one block and supplies no noninferiority interval.

## Regression repair candidate

The motion estimator uses consecutive permitted observations. It accounts for
observed horizontal knockback and learns how long the opponent keeps moving
in one direction. It projects continued movement for a bounded duration,
then releases the direction. Ground movement, jump, platform drop and
flight paths retain separate probabilities through the allowed horizon.
A separate estimate of position hit probability uses feedback from matured
observations at matching horizons. Tests cover the sampling phase, path
retention, ability cooldown boundaries and the information boundary.

The fixed-input runner samples at the engine controller callback and
reports pooled and block-weighted errors, round-end omissions, sampled
position bounds and ability scores. Readiness labels probe an isolated
engine step from the evaluated state. The timing score includes an explicit
outcome for no activation. The readiness baseline holds the initial observed
state and the timing baseline assigns all mass to no activation. These are
development controls. Rare ability labels and landing errors require more
fixtures before an acceptance decision.

Run tactical and timing comparisons on an idle single worker. Use distinct
development and final seed sets. Preserve the existing acceptance limits
when assessing the candidate.

### Development results after the repair

Two eight-match seat-swapped position screenings used candidate bundle
`aa714f1c` and seeds `118977561` and `339861641`. Lower is better.
The screens cover a subset of the roster and maps.

| Horizon | D mean A | E mean A | D mean B | E mean B |
|---|---:|---:|---:|---:|
| 100 ms | 33.89 | 18.85 | 33.53 | 20.92 |
| 300 ms | 101.90 | 65.57 | 100.99 | 69.54 |
| 600 ms | 148.81 | 111.58 | 168.43 | 124.68 |
| 1,200 ms | 213.21 | 142.29 | 255.84 | 160.81 |
| 2,000 ms | 277.82 | 166.72 | 316.26 | 197.13 |

P95 also fell in both screens. Starting position alone gave lower mean
errors than E at 600 ms and beyond in both screens. In the four
head-to-head games of the tactical smoke block, the candidate scored
25%. The short identical-state CPU screening exceeded both AI time
ceilings. The candidate remains opt-in pending performance and gameplay
acceptance. Full mirror, matchup, rare state, and memory coverage remains
pending.

Current measurements are under `benchmark-results/e-rework/`.

On the same tactical smoke block, a temporary bundle with the new aim
adjustment disabled scored 50%. Disabling only the attack readiness
adjustment scored 25%. This single block identifies aim integration as a
target for further controlled comparisons. It does not estimate general
match performance.

## Follow-up on long horizons and combat

In `65f041a`, all ordinary movement branches released horizontal input by
300 ms. A grounded path could then remain fixed, even after a landing or
recovery from a stun. An initial misread of direction persisted through
the entire forecast. The new continuation branches share the first 300 ms
and then allow renewed movement to either side. The target displacement
scales with speed and the square root of elapsed time times learned run
duration. This bounds the effects of assuming uninterrupted movement.
All branches still pass directional inputs through the engine's movement
rules. Jump and platform drop alternatives resume only when available.

The representative position gradually discounts uncertain displacement,
accounts for available horizontal space and recent observed height, and
stays within the sample bounds. It is a statistical position estimate.
Collision checks need a concrete trajectory because a point between two
paths can create or erase a predicted hit.

Development replays of the two eight-game screens above gave the following
pooled errors. Each cell shows mean / P95 in pixels.

| Horizon | Stationary A | E A | Stationary B | E B |
|---|---:|---:|---:|---:|
| 600 ms | 109.5 / 230.2 | 99.6 / 211.3 | 115.3 / 243.8 | 103.7 / 212.8 |
| 1,200 ms | 139.8 / 293.5 | 127.3 / 274.3 | 153.2 / 323.3 | 135.7 / 296.7 |
| 2,000 ms | 162.6 / 341.9 | 150.7 / 325.5 | 180.2 / 356.1 | 154.2 / 323.5 |

Both screens have only four seat-swapped blocks. At 2,000 ms the energy
score decreased from 160.0 to 125.3 on A and from 189.3 to 139.7 on B.
The short-term mean and P95 were unchanged to one decimal place.

In the original tactical smoke block (seed 52816437), separating the old
coordinate correction by consumer gave 3/4 wins with movement correction
alone and 1/4 with combat correction alone. The first differing inputs in
the four paired traces changed three attack decisions and one skill decision
while keeping the selected movement. A single block cannot establish
noninferiority.

### Independent position screen

The unmodified fixed-input runner used Node 22.24.0, D `91e5b105`, seed
`279481033`, 20 matches and 10 seat-swapped blocks. This schedule covers
all five maps and six characters. It is a development check.

| Horizon | Stationary mean | E mean | Stationary P95 | E P95 | Block mean E minus stationary, 95% interval |
|---|---:|---:|---:|---:|---:|
| 600 ms | 104.99 | 96.56 | 225.00 | 209.05 | −11.5 to −5.5 |
| 1,200 ms | 134.22 | 121.53 | 312.23 | 278.94 | −19.3 to −8.5 |
| 2,000 ms | 160.07 | 140.23 | 351.71 | 311.64 | −36.6 to −14.3 |

All values are in pixels. The 600 and 1,200 ms mean reductions of 8.03%
and 9.45% fall short of 10% relative to the stationary reference.
At 2,000 ms the reduction is 12.40%. The corresponding D mean errors
were 152.20, 227.00 and 280.19 px. At 600 ms the default-map archer mirror
block was 0.1 px worse than stationary. The other nine blocks improved.

To reproduce the fixed-input screen and the original combat regression block
with the candidate enabled, use the extracted D checkout from above.

```sh
npm run bench:forecast -- --baseline node_modules/.cache/mat-die-d --games 20 --seed 279481033 --out benchmark-results/e2/independent
node src/engine/ai-tactical-benchmark.mjs --baseline node_modules/.cache/mat-die-d --opponent-forecast --seed 52816437 --smoke --workers 1 --skip-cost --out benchmark-results/e2/tactical-final
```

### Combat screen

The enabled candidate won three of the four original head-to-head smoke
games, up from one in `65f041a`. In that block, D and candidate self-play
had 25.63% and 21.11% non-strategic stalemate time, respectively.

A separate development screen used the headless `runMatch` harness with
seed 84391361, perfect difficulty, active tactical failure handling, 60 s
rounds and diagnostics. Both E versions faced D. Each fixture used both
seats and both candidate assignments, with environment and character seeds
derived from the tactical benchmark's scenario block. A draw scored 0.5.

| Map | Nonmirror | Mirror |
|---|---|---|
| Default | Ice Mage / Gladiator | Reaper |
| Wasteland | Hacker / Archer | Rocketeer |
| Graveyard | Gladiator / Ninja | Archer |
| Jungle | Ninja / Reaper | Mage |
| Volcano | Scientist / Ice Mage | Hunter |

| Group | Games per version | Previous E | Revised E | Revised E one-sided 95% lower bound |
|---|---:|---:|---:|---:|
| Nonmirror | 20 | 40% | 57.5% | 50% |
| Mirror | 20 | 45% | 50% | 40% |

The lower bounds use the fifth percentile over all bootstrap resamples of
the five four-game blocks per group. With so few blocks the result is
exploratory. The mirror lower bound falls short of the 48% gate.

Repeated-hit failure entries on the E side rose from 11 to 18 in the 20
nonmirror games. These are detector events. The two largest increases
were Scientist / Ice Mage and Ninja / Reaper. The eight-game recheck of
those fixtures at seed 49273811 gave 14 to 7 entries and 50% to 50%
score. The Jungle Mage mirror fell from 2/4 to 1/4 on the first seed and
rose from 1/4 to 2/4 on recheck. These samples leave the regressions
unresolved. Keep E opt-in pending broader verification and the deferred
cost assessment.
