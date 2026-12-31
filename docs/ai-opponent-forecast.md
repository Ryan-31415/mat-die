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
unresolved. Keep E opt-in pending broader verification, including the
full cost assessment.

## Forecast cost screen

The policy builds the primary path when it needs an aim point. Distribution
queries create the remaining branches. The six follow-ups reuse the primary
path through 300 ms and resume from its state at the split. This includes
landings before the split and works when the primary path was already queried
at a later time. Within each horizontal direction the forecast also reuses
the horizontal path for queries before the first eligible jump or platform
drop. Eligibility is checked after status timers advance. All caches belong
to the current observation. Read `forecast.landingMs` directly. It is a
prototype getter, so spreading a forecast no longer runs a full simulation
or copies that field.

Line exposure can add risk only when the attack is active and the baseline
path misses. Hits on any branch have the same cost at a given time. A baseline
hit already charges the full amount. The risk loop resolves each required
distribution once across candidates. Sampling, validation cadence, branch
weights and the 600 ms taper are unchanged.

For a paired CPU screen, first extract D as in the development checks and
extract the previous E into a separate directory. On Linux select an available
CPU with `taskset`. The example uses CPU 1.

```sh
mkdir -p node_modules/.cache/e854d7c
git archive e854d7c2 src | tar -x -C node_modules/.cache/e854d7c
taskset -c 1 node --single-threaded --max-semi-space-size=64 --initial-old-space-size=512 --expose-gc \
  src/engine/ai-forecast-cost.mjs --baseline node_modules/.cache/mat-die-d \
  --before node_modules/.cache/e854d7c > benchmark-results/e-forecast-cost.json
```

One worker records D inputs and replays them in the D engine. The two
perfect controllers use seeds 31 and 32. Each run includes 200 ticks from
each of four fixtures, with 1,600 decisions. The runner balances all six
orders, warms up for 12 runs per version, then keeps 12 paired observations.
It reports the median of paired percentage changes separately from the
median absolute costs. The decision P95 uses raw per-decision times.
Heap readings after each six-run cycle cover the combined process.
The internal stage profile is a separate instrumented pass. Forecast
construction is now included in the forecast timer. On-demand line queries
are inside candidate threat time. Nested timers overlap.

This screen measures short fixed-input workloads. It does not test closed-loop
match quality, browser frame latency or long-session memory stability.

### Local check against E at `e854d7c2`

A separate instrumented replay of the 1,600 decisions above counted work
inside the opponent predictor. The counts exclude engine movement and
movement candidate simulation.

| Operation | Previous E | Optimized E |
| --- | ---: | ---: |
| Paths created | 15,470 | 4,146 |
| Player movement steps | 161,041 | 97,490 |
| Position distribution slices | 4,191 | 951 |
| Primary aim queries | 53,652 | 39,678 |

Inputs, random state and pending forecast checks matched at every tick of
that replay. A separate five-difficulty replay checked both seats for the
first 210 ticks of eight games. The fixed forecast replay used seeds
118977561 and 339861641, eight games per seed.
All 4,843 forecast rows matched byte for byte.

On an AMD EPYC 9V74 cloud worker with Node 22.24.0 and the flags above,
the isolated run produced the following medians. Delta columns use the
paired changes. The cgroup CPU throttling counter did not advance.

| Cost | D 91e5b105 | E e854d7c2 | Optimized E | vs D | vs previous E |
| --- | ---: | ---: | ---: | ---: | ---: |
| Both controllers, ms per simulated second | 39.83 | 61.03 | 37.32 | −3.0% | −37.1% |
| Decision P95, µs | 417.0 | 577.0 | 431.5 | +5.4% | −24.2% |
| Whole simulation, ms per simulated second | 41.21 | 62.99 | 38.83 | −2.6% | −36.5% |

The median changes fit the +10%, +15%, +10% limits. P95 missed the +5%
goal. The middle half of paired changes against D spanned −7.9% to +18.3%
for AI, −5.3% to +30.3% for P95 and −7.8% to +14.3% for the simulation.
Treat these as development results. The four post-GC heap readings were
20.95, 21.40, 20.50 and 21.78 MB for the combined process.

The separate profiling pass measured the following µs per decision.

| Stage | D | Previous E | Optimized E |
| --- | ---: | ---: | ---: |
| Perception | 21.2 | 25.5 | 21.5 |
| Learning | 4.6 | 22.7 | 19.8 |
| Frame preparation | 57.6 | 55.2 | 36.5 |
| Opponent forecast | 24.2 | 97.0 | 121.2 |
| Movement selection | 430.2 | 482.4 | 542.6 |
| Candidate threat within movement | 51.6 | 76.3 | 58.9 |
| Combat selection | 24.1 | 32.5 | 38.6 |

Internal timing adds calls inside the candidate loop and changes JIT
behavior. The forecast timer also covers construction only in the optimized
version. Use call counts to identify eliminated work and the paired runs
to estimate overall savings. This single profiling pass cannot attribute
a specific fraction of the time savings to an individual change.

### Independent cost and browser checks

A second isolated cost run used 400 ticks per fixture. The fixtures were
Hacker–Archer on Jungle (seed 408379103), Ice Mage mirror on Graveyard
(1710729153), Scientist–Ninja on Volcano (304892723) and Reaper–Rocketeer
on Wasteland (2751364120). It kept the same engine, warm-up, order, Node
flags and controller seeds as the original run.

| Cost | Optimized E vs D | Optimized E vs previous E |
| --- | ---: | ---: |
| Both controllers per simulated second | −2.7% | −31.4% |
| Decision P95 | −1.9% | −19.4% |
| Whole simulation per simulated second | −0.3% | −30.9% |

The paired medians reproduced the three cost limits on this workload.

The Chromium 156 headless DOM benchmark measured a perfect AI in single-player
mode on Jungle. E was enabled in the candidate bundle. Each version had five
three-second samples and 20 input probes. The median of the sample frame P95s
was 16.8 ms for both. Median frame P99 was 33.4 ms for D and 16.8 ms for E.
Median input-to-next-frame latency was 2.9 ms for D and 9.65 ms for E,
while input-to-DOM latency was 1.9 ms and 1.7 ms respectively. All E probes
moved in the tick after receipt. The short and long pause checks passed.
This browser run covers one headless configuration and one matchup. Its
presentation latency depends on when input falls relative to the frame.

### Long-running process memory

Each version ran in a fresh Node 22.24.0 process through 52 best-of-three
matches across four fixtures, with a forced collection after each batch of
four matches. Seeds started at 48517018 and advanced once per match. The
first three batches were treated as warm-up.

| Version | Simulated ticks | GC heap, batches 3–7 | GC heap, batches 8–12 | RSS, batches 8–12 |
| --- | ---: | ---: | ---: | ---: |
| D | 141,287 | 13.23 MB | 13.70 MB | 168.43 MB |
| Optimized E | 129,096 | 13.81 MB | 14.11 MB | 196.94 MB |

Batch numbers are zero-based and cells report medians. E retained 0.41 MB
more heap and occupied 28.51 MB more RSS in the last five batches. Its
post-collection heap increased by 0.30 MB between the two windows, compared
with 0.47 MB for D. Array buffer memory was 0.87 MB throughout both runs.
There was no greater sustained growth in E's retained heap over this run.
The two policies naturally produced different match durations. RSS includes
the runtime, compiled code and allocator capacity.

### Closed-loop combat verification

The tactical benchmark ran `--development 640 --opponent-forecast
--skip-cost --workers 2` against D at `91e5b105` for each of the two
independent seeds below. Each seed had 80 environment blocks. Each block
contained two seat-swapped D self-play matches, two E self-play matches
and four cross-version matches. Score bounds use the harness's 5,000
block resamples. Self-play bounds use 5,000 paired block resamples and
take the fifth or 95th percentile as appropriate.

| Metric | Seed 397112761 | Seed 2498104133 | Minimum adoption criterion |
| --- | ---: | ---: | --- |
| Nonmirror score and lower bound | 49.38% / 46.88% | 52.19% / 49.69% | ≥50% / >48% |
| Mirror score and lower bound | 46.56% / 43.44% | 46.88% / 42.50% | ≥50% / >48% |
| Overall stagnation change and upper bound | +0.35 / +1.78 pp | +1.42 / +3.49 pp | ≤+0.50 / ≤+1.50 pp |
| Nonstrategic stagnation change and upper bound | +0.35 / +1.49 pp | +1.37 / +2.72 pp | ≤+0.30 / ≤+1.00 pp |
| Timeout change and upper bound | +0.63 / +3.13 pp | 0.00 / +1.88 pp | ≤+0.50 / ≤+1.50 pp |
| Repeated-hit episode change and upper bound | −1.74% / +14.83% | −14.37% / +4.73% | ≤+5% / ≤+15% |
| Tactical recovery change and lower bound | −0.19 / −2.20 pp | −1.64 / −4.41 pp | ≥−3 / >−7 pp |

Repeated-hit episodes are normalized by simulated time and count entries
into the detector state. Tactical recovery is the fraction of completed
trials classified as improved, including expired and interrupted trials
in the denominator. Trials still pending at match end are excluded.

Volcano's nonstrategic stagnation increased by 3.39 and 2.22 percentage
points on the two seeds. Hunter's nonmirror score delta changed from
−18.75 to +18.75 points relative to its paired D baseline. Ice Mage's
mirror score was 37.50% and 56.25%, and Rocketeer's was 53.13% and
50.00%. Repeated-hit episodes per simulated minute for Ice Mage changed
from 0.40 to 0.35 and from 0.64 to 0.88. For Rocketeer they changed from
0.29 to 0.42 and from 0.79 to 0.75. These character samples leave the
localized repeated-hit risk unresolved.

E does not meet the combat noninferiority gates. Both seeds reproduce the
mirror shortfall and Volcano stagnation increase. Cost savings alone do
not support default activation.

### Mirror regression correction

Movement scoring now uses the existing contact path when computing a
straight projectile's arrival. The confidence-weighted position still
contributes to facing and range estimates. Diagnostic traces include
the contact, physical and blended coordinates, straight-shot arrival
and candidate scores. A replay can compare decisions from the same
matured observation and join observed hits after the match.

On the two original development seeds, the correction reproduced all
128 straight-projectile mirror results from the diagnostic experiment.

| Fighter | Previous E | Corrected E |
| --- | ---: | ---: |
| Mage | 12 / 32 | 16 / 32 |
| Ice Mage | 15 / 32 | 16 / 32 |
| Hacker | 15 / 32 | 15 / 32 |
| Rocketeer | 16.5 / 32 | 17 / 32 |

The aggregate gain was 5.5 points. For example, in Mage match 34 on
seed 2498104133, the two versions first diverged on tick 328.
The score for holding position fell from 22.26 to 21.24 and overtook
moving right at 21.76. Both versions scored the immediate risk at zero.
The developmental result across all 320 mirrors is 155 / 320
(48.44%). The original two seeds were used to choose the correction.
The predictor replay produced the same 4,843 records before and after
the change.

Independent seeds 3806482397 and 726091547 use `--development 800
--opponent-forecast --skip-cost` with the same D checkout. Each set
has 50 mirror blocks and 50 nonmirror blocks across all ten fighters
and five maps. Seat assignment and controller seeds remain paired.
From the previous 80 blocks per group, mirror and nonmirror block-score
standard deviations were 0.154 and 0.106. An approximate one-sided 5%
test at the 53% and 52% targets would need about 59 mirror and 44
nonmirror blocks for 80% power against the 48% floor. Each seed remains
a separate replication and the combined sample contains 100 blocks per
group. The existing adoption criteria apply to both independent runs.

The repeated cost checks stayed within the maximum D-relative limits.

| Fixed-input workload | AI cost | Decision P95 | Whole simulation cost |
| --- | ---: | ---: | ---: |
| Original | −2.64% | +6.94% | −2.91% |
| Independent | +3.71% | +9.69% | +4.86% |
| Maximum | +10% | +15% | +10% |

The decision P95 missed the +5% target in both. The isolated headless
Chromium rerun measured frame-interval P95 of 33.4 ms for D and 16.8 ms
for corrected E. The input-to-next-frame median was 3.30 ms and 7.70 ms,
respectively. The 20 E probes registered movement in the next tick and
the pause checks passed. These measurements cover one browser fixture.

Additional development checks compared each change with the contact-path
correction on the same games. On the Default and Jungle fixtures, changing
facing or range inputs gained zero points in 48 matches. Using the contact
path for all melee attacks lost one point in 48 matches. Separating Reaper
flight and bat benefit gained one point in 16 matches, all on one seed.
Disabling readiness or extra line risk gained zero points in 64 and 32
matches respectively.

The melee branch experiment discounted baseline contacts when the two
position paths disagreed within 300 ms. It evaluated each branch at the
contact tick and preserved the baseline cooldown. It lost one point in
48 matches. Allowing uncertain offensive benefit in the direction
retention check produced the same results. Neither experiment was
included in the independent candidate.

Limiting the blend to 300 ms gained five points on development seed
397112761 and lost one on seed 2498104133 across 144 matches per seed.
The opposite directions left the shorter blend outside the candidate.

#### Independent combat results

Each preselected seed completed all 800 matches. Score bounds and
self-play intervals use the block bootstrap described above.

| Metric | Seed 3806482397 | Seed 726091547 | Minimum adoption criterion |
| --- | ---: | ---: | --- |
| Nonmirror score and lower bound | 49.00% / 47.00% | 50.00% / 48.00% | ≥50% / >48% |
| Mirror score and lower bound | 52.00% / 49.00% | 51.00% / 48.00% | ≥50% / >48% |
| Overall stagnation change and upper bound | +0.62 / +2.13 pp | −0.10 / +0.74 pp | ≤+0.50 / ≤+1.50 pp |
| Nonstrategic stagnation change and upper bound | +0.96 / +2.34 pp | −0.19 / +0.47 pp | ≤+0.30 / ≤+1.00 pp |
| Timeout change and upper bound | −1.00 / +1.00 pp | +0.50 / +2.00 pp | ≤+0.50 / ≤+1.50 pp |
| Repeated-hit episode change and upper bound | +1.25% / +13.27% | +2.18% / +15.22% | ≤+5% / ≤+15% |
| Tactical recovery change and lower bound | +0.15 / −0.87 pp | −1.55 / −4.01 pp | ≥−3 / >−7 pp |

The mirror point estimates cleared 50% on both seeds. The first seed
also cleared the lower-bound gate. The second seed's lower bound
equaled 48%, which falls short of the strict threshold. Nonmirror
noninferiority also fell short. E remains opt-in.

Mage, Ice Mage and Rocketeer scored 50% in mirrors on both independent
seeds. Volcano's self-play nonstrategic stagnation changed by +3.58
and −1.13 percentage points. Ninja's changed by +2.22 and +3.86
points. Hunter's mirror score was 50% on the first seed and 35% on
the second. Per-character slices remain small. Ice Mage's repeated-hit
episodes per simulated minute changed from 0.24 to 0.20 and from 0.71
to 0.89. Rocketeer's changed from 0.59 to 0.60 and from 0.135 to 0.138.

The 291 related tests and 77 engine tests passed. The engine suite
required a standalone run with permission to spawn the benchmark
subprocesses. Type checking and the production build passed, and lint
reported seven existing warnings.
