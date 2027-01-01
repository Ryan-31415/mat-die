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

### Follow-up on stronger combat performance

D remained at `91e5b105` and the comparison E was `f67dcce`.
The replay reproduced the stored winner, ending tick and stagnation
summary for 20 self-play matches, including the Ninja–Scientist
regressions on Volcano and Graveyard. The first input differences
appeared during approach or pressure in several of those games.
The replay did not establish that one goal rule caused the later
stagnation across those games.

The movement experiment compared the first future legal attack window
on up to three physical opponent branches for up to three existing
safe movement candidates. It was screened on 16 known development
blocks, then on 16 different blocks from the same two development
seeds. The 192 replays included both seats, E versus D and E self-play.

| Development seed | Nonmirror E → experiment | Mirror E → experiment | Self-play nonstrategic stagnation |
| --- | ---: | ---: | ---: |
| 3806482397 | 15/32 → 15/32 | 16/32 → 18/32 | 24.47% → 24.58% |
| 726091547 | 19/36 → 19/36 | 14/28 → 16/28 | 7.52% → 7.54% |

The mirror gain accompanied unchanged nonmirror points and no
improvement in the self-play stagnation rate. The experiment was
removed from live decision making. Some self-play improvements and
regressions canceled each other in the first seed. These targeted
blocks do not establish an effect on the full roster and maps.
The next stage needs evidence connecting the remaining stalls to
reachable positions or missed attack windows before goal scoring is
changed.

The forecast benchmark now accepts `--candidate` for a frozen E
checkout and `--matured` for the delivered Perfect observation. It
adds Energy Score baselines, movement and grounded-state Brier scores,
calibration by probability bin and penalized missed landings, while
retaining the legacy fields. A development run writes timing counts.
A different seed can score against those frozen frequencies via
`--timing-prior <timing-counts.json>`. Its eight-game matured run produced
2,136 identical rows against the frozen E checkout and the retained
policy. At 600 ms the mean improvement over stationary was 8.32%.
At 100 ms position ECE was 0.161. Both fell outside the new minimums
in this development sample.

The tactical benchmark accepts `--final-forecast 900` or
`--final-forecast 1800` with `--current-e`, an explicit seed,
`--opponent-forecast` and `--skip-cost`. The dry runs contain 12,450
and 23,250 games per seed. They preserve seats, role seeds, the full
roster and all maps. Reports include separate absolute and paired score
statistics, adjusted character and map scores, paired recovery and
stagnation bounds, and combat gates. The cost tool adds raw P99 and a
`--live` option for closed-loop measurement.

No candidate advanced to the independent adoption run. The new
schedule was verified without running it. Forecast validation still
needs independent samples, rare-event coverage and a frozen
development-frequency baseline for activation timing. Goal and
predictor changes, the new cost limits and browser acceptance also
remain open. E's status remains opt-in.

### Calibration, legal input windows and landing goals

Development only. D is `91e5b105` and the pre-change E is `f67dcce2`.
The earlier independent seeds have now been used for development. They
cannot be reused for an adoption test. D remains the default.

#### What changed

The old confidence mixed trust in learned motion with the probability
of being within 20 px of a point. In the first 454 matured 100 ms
predictions, the mean probability was 0.358 and the hit frequency was
0.518. The candidate keeps trust for steering and estimates hit
probability from path concentration, speed, movement locks, information
age and the capped history of delivered validation outcomes. The prior
has weight eight. Neither the hit radius nor the scoring population
changes. The predicted frequency became 0.540 against 0.599 observed.
ECE fell from 0.161 to 0.075 and Brier loss from 0.276 to 0.241.

The movement classes use displacement after applying forces and terrain.
A dash or push no longer trains voluntary movement on the same sample.
The visible ability event still counts. A held shield contributes one
start. Newly observed movement has a short continuation, while surviving
runs keep part of their momentum. A falling branch can jump on the first
legal tick after landing. Later alternatives share their prefix until
a vertical input becomes possible. Long estimates retain evidence of a
grounded stop, constrain drift to the sampled bounds and incorporate
the relative height and distance of the two fighters.

Readiness at the target simulates the *next* input after cooldown
reduction. The probability of a first cast uses only the preceding
intervals, including a no-cast outcome. The estimator accounts for
spent charges, competing skill mana before ultimate, shield maintenance
and observed charge expiry. Unknown resources cannot justify a move
that requires a definite lack of mana.

#### Fixed-observation screen

Use Node 22 and D and E source directories. Collect a development prior
with the same observation protocol. Run each predictor on the same
D self-play, excluding frozen post-round states. The labels are joined
offline. Example commands from the repository root follow.

```sh
D=node_modules/.cache/mat-die-d
E=node_modules/.cache/e-next-before
OUT=benchmark-results/forecast-check
node src/engine/ai-forecast-benchmark.mjs --baseline "$D" --matured --games 24 --seed 279481033 --out "$OUT/prior"
for seed in 385137128 2431576031; do
  node src/engine/ai-forecast-benchmark.mjs --baseline "$D" --candidate "$E" --matured --games 50 --seed "$seed" --timing-prior "$OUT/prior/timing-counts.json" --out "$OUT/$seed-before"
  node src/engine/ai-forecast-benchmark.mjs --baseline "$D" --matured --games 50 --seed "$seed" --timing-prior "$OUT/prior/timing-counts.json" --out "$OUT/$seed-after"
done
```

The two 50-game development replays used cached observations and 25
seat-paired blocks each. The table reports percent reductions in mean
Euclidean distance. The reference is D through 300 ms and the unchanged
observed x and y thereafter. The lower bounds resample whole blocks
10,000 times and preserve the original observation weights.

| Horizon | Reduction | One-sided 95% lower | Reduction vs D | Reduction vs frozen E | Candidate ECE |
| --- | --- | --- | --- | --- | --- |
| 100 ms | 51.0 / 47.5 | 44.5 / 42.2 | 51.0 / 47.5 | 7.9 / 6.8 | .041 / .033 |
| 300 ms | 41.7 / 39.3 | 37.4 / 36.0 | 41.7 / 39.3 | 3.9 / 3.3 | .019 / .022 |
| 600 ms | 13.2 / 12.5 | 11.4 / 11.2 | 37.8 / 37.3 | 4.4 / 4.0 | .017 / .013 |
| 1,200 ms | 10.5 / 10.7 | 8.6 / 8.9 | 44.4 / 43.6 | 2.2 / 1.9 | .006 / .011 |
| 2,000 ms | 11.8 / 12.3 | 10.0 / 10.1 | 48.9 / 49.3 | 1.2 / 1.4 | .008 / .010 |

P95 was lower than the respective reference throughout. The second
100 ms P95 increased by about 1 px against frozen E. The 50 ms
three-way action Brier fell from .419/.425 to .352/.367. The 300 ms
outgoing melee reach Brier improved by 14.6/8.3% against frozen E.
Incoming reach improved by 13.6/11.2% and incoming reach combined with
attack readiness by 36.8/42.9%. Each uses the fixed observer position
and permits turning. These tests isolate geometric opportunity. Actual
damage depends on input choice, target response and timing.

Landing remains a blocker. At 2 s, time error fell by only 0.04/3.3%
and location error by 4.5/5.5% against vertical fall at fixed x. The
first seed had 84 pass-through and jump sequences accounting for about
93 of 143 seconds of absolute error. The second had 61 accounting for
about 54 of 120 seconds. Repeat rates after a chain varied sharply.
Blindly extending a run until landing increased the sum of location
errors by about 80/88 thousand px in an offline horizontal extrapolation
on completed landings. Weighted medians, selecting a single platform,
and adding an unconditional pass-through alternative did not establish
a reliable gain. A future experiment needs observable evidence of
drop-through intent before committing to a different landing level.

#### Combat evidence and exclusions

The movement planner can propose waiting on the current support for a
descending target. At 300 ms a majority of the precision-adjusted mass
must land nearby on that support. The existing planner compares both
goals with the same random preview. The alternative must retain combat
actions, remain supported and avoid increased risk, damage or control.
It cannot replace an emergency response, tactical recovery or deliberate
wait. During cooldown a defensive reposition requires evidence of a
threat. On a 128-game ablation this proposal gained eight points. Of
ten games with flipped winners, changing just the first input won five
and switching for 18 ticks won nine, versus one for the control. This
conditional diagnostic overrepresents decisive situations.

The engine decrements cooldown before melee contact. The opt-in policy
uses that first legal tick. Applying the same rule to ranged launches
broke projectile timing and reproduced an extended stall in the ranged
ablation. A separate straight-shot alternative scored 58 vs 61 on 120
nonmirror games and 4 vs 10 on 24 mirrors. Neither was retained. A
second attack hazard based on newly ready samples had opposite effects
across the two small timing screens and was also excluded.

In static standoffs both fighters could face away because the risk of a
sustained walk prevented a safe turn. A one-step evaluation now models
releasing movement, only when the input schedule permits it and the
target is likely to stay on the same support. The approach variant also
requires an existing pressure goal and evidence against an imminent
cast. A separate stalled spacing case stopped at 175.002 px. Navigation
accepted the spacing but the wait timer never started. Reusing the
navigation tolerance for a confirmed stationary standoff reduced that
case from 39.6 to 1.6 s. The change preserves recovery and clock leads.

On all 15 Ninja blocks per seed (30 self-play games each), nonstrategic
time D / E / candidate was 5.83 / 8.04 / 4.43% and 4.49 / 8.35 / 3.27%.
Jungle still increased by 0.91 and 2.58 pp in that slice. Recovery
success in the second Ninja slice fell from 13.64% to zero. This is a
small subgroup requiring follow-up.

The 50 nonmirror blocks per seed used four cross-version games per
block. The candidate scored 101/200 and 110/200 against D, compared
with 98/200 and 100/200 for frozen E. Map-stratified block resampling
gave absolute lower bounds of 46.0% and 52.0% using the tactical runner. The lower bounds on
paired change vs frozen E were −3.5 and +2.5 pp. Graveyard scored
42.5% and 50%. The adjusted score is 50% plus the change against
same-character, same-seat D self-play. Scientist had raw/adjusted
20/35% on the first seed and Hacker 35/35% on the second. These
development results do not establish superiority or noninferiority
across seeds.

#### Remaining safety and performance gaps

A 20-block mirror screen per seed produced 40.5/80 and 45/80 points
against D (frozen E 40 and 41). The corresponding one-sided lower
bounds were 40.625% and 48.75%. These smaller mirror samples do not have
the precision of the nonmirror screen.

In a separate paired self-play screen the same four roster offsets
(0, 3, 5 and 8) per map were used for both matchup classes, 40 blocks
and 80 games per seed. The table gives candidate minus D and the
one-sided 95% bound relevant to the gate. Repeated hits are failure
entries per player-minute. Recovery is improved divided by completed
trials, including expired and interrupted trials.

| Metric | 3806482397 change / bound | 726091547 change / bound |
| --- | --- | --- |
| Total stagnation (pp) | +0.98 / +3.61 | +1.11 / +3.49 |
| Nonstrategic (pp) | +0.33 / +1.43 | +0.54 / +1.93 |
| Timeouts (pp) | 0 / +5.00 | +2.50 / +5.00 |
| Repeated-hit entries (relative %) | +5.76 / +39.85 | −43.76 / −6.75 |
| Recovery (pp) | +1.55 / −0.68 | −3.81 / −9.77 |

Nonstrategic time D / frozen E / candidate was 13.64 / 15.99 / 13.96%
and 11.80 / 11.27 / 12.34%. The small changes in the aggregate hide
large changes in a few games. Ice Mage vs Hacker on Wasteland and
Graveyard added 13.2 and 10.3 seconds on the first seed. Scientist and
Hacker mirrors added 11.0 and 9.1 seconds on the second. Both static
and dynamic stalls occurred. The successful close-range standoff fix
does not address prolonged ranged exchanges.

For six selected nonmirror losses the observed E state was held fixed
until the first key difference. Only that input changed the winner in
two games. Substituting the first 18 ticks changed it in four. In
Scientist vs Hunter on Default (first seed, tick 463) the opponent did
land at the predicted height. Both immediate risk values were zero.
Giving up the jump while already losing the exchange changed the
outcome. In Hacker vs Rocketeer on Graveyard (first seed, tick 768)
the opponent instead returned to the air. A blanket veto on using a
landing goal while any failure was detected scored 6 and 8 against
the candidate's 5 and 10 in two 16-game screens. It was excluded.
These are diagnostic counterexamples selected by outcome.

The combat samples above describe the development policy before the
last cache and boundary checks. The final code restricts shield starts
to a capable fighter, excludes releases after an observed overcharge
and hides contacts beyond fractional prediction horizons. A direct
eight-game replay of the final predictor matched all 2,116 scored rows
of the cached run. Reusing horizontal path prefixes at the first legal
vertical fork matched all 7,735 scored rows of the 24-game replay.
The 20,122 paired calls across the five presets and disabled policy
matched on inputs, memory, random state and queued validations. None
of these checks substitutes for independent final combat validation.

The candidate fails the development gates. Keep the independent seeds
unused. Do not enable E by default or interpret the selected blocks
as a full-roster estimate.

The tactical score calculation now uses the actual block count and raw
point sums. The previous draft had undefined references after changing
from block means to point sums. The regression tests cover unequal
block lengths, draw scoring, null intervals with no resampling support,
and the distinction between absolute and paired lower bounds. The
development script's separate resampling stream gave 46.5% and 40.0%
for the first seed's nonmirror and mirror lower bounds. The values
above use the repository scorer's deterministic draws on the same
results. Both calculations reject adoption.

#### Resource checks

Node 22.24.0 used a single pinned worker with forced GC between cycles.
The original four cost fixtures used 200 ticks each, two warm-up cycles
and 12 measured orders. Fixed input follows D's keys. Closed loop uses
the measured controller's keys. The figures are medians of paired
percentage changes, computed before rounding. Neither run increased the
cgroup throttle count.

| Cost | Fixed vs D | Fixed vs frozen E | Closed loop vs D | Closed loop vs frozen E |
| --- | --- | --- | --- | --- |
| AI per simulated second | −0.34% | +1.24% | −0.59% | −4.12% |
| Decision P95 | +6.48% | +4.96% | +10.18% | −1.48% |
| Decision P99 | +37.80% | +0.72% | +31.19% | −0.24% |
| Simulation per simulated second | −0.69% | +1.03% | −1.08% | −2.94% |

The P99 and closed-loop P95 fail their limits. Stage timing is separate
and includes instrumentation overhead. Fixed-input forecast construction
and validation used 24.6 / 105.9 / 118.7 µs per decision for D, frozen E
and candidate. These stage averages cannot by themselves identify the
cause of the tail. Measure long-horizon validation and allocation by
decision percentile before spending more on the average path.

Chromium 156 headless on Jungle used the DOM renderer, five three-second
samples per version and 20 input probes. The median sample frame P95
was 16.8 ms for D and 16.7 ms for the candidate. Median input to tick
was 1.0 ms for both. Median input to next frame increased from 3.7 to
8.7 ms and P95 from 7.1 to 14.5 ms. Both pause checks passed. A short
headless check cannot establish browser stability over a long session.

Each version ran 52 additional matches in separate Node processes under
the memory protocol above. Post-GC heap medians changed from 13.26 to
13.74 MB for D and 13.66 to 14.31 MB for the candidate across batches
3–7 and 8–12. The final heap difference was +4.14%. Median RSS in the
last window was 156.39 vs 198.55 MB. D ran 141,287 ticks and the
candidate 161,988 ticks. No continuous increase was observed in the
last five batches. This does not rule out a longer-term leak.

#### Final predictor checks

The visible full-charge boundary matters for timing. In observations
within 300 ms before full charge, 58% of 26 and 57% of 30 samples
released in the next 300 ms. The estimator predicted 9% on both seeds.
Adding a release opportunity at the shared full-charge limit and a
300 ms half-life for waiting after it raised the estimates to 46% on
both. The early-release hazard and the no-release outcome remain. A
hidden timer cannot drive the change. Overcharge cancels release before
the engine handles the key. The new tests cover both limits.

On rechecking all 49,601 scored rows, skill readiness and first-event
loss decreased at all five horizons on both seeds relative to the
expiry-only model. The 300 ms improvements vs readiness persistence
were 47.6/49.1% and vs the held-out activation histogram 21.7/19.5%.
At 2 s these were 56.4/62.1% and 28.7/26.5%. The raw timing improvement
at 2 s vs the expiry-only model was 0.0091/0.0104. At that horizon
skill readiness ECE increased slightly by 0.0003/0.0012. Across
abilities and horizons the smallest activation improvement was 6.5%
for basic attack at 2 s. The estimator's release probabilities are
available for scoring. The close-gap rule queries only the no-spend
readiness, so these gains do not explain the combat gains. Timing and
browser cost measurements preceded the final release adjustment.

The existing scripted 50 ms reversal check took 900/1,950/2,600 ms for
the learned retreat rate to exceed approach after 1/3/6 s of approach
in both versions. An additional diagnostic required three successive
50 ms movement Brier losses below one third. That took 150 ms in
frozen E and 200 ms in the candidate on the sparse script. With
60 Hz observations and 300/600/1,000 ms approaches it took 150 ms in
both. These probes show no recovery improvement. They do not establish
the independent pattern-change criterion.

The local screening manifests account for 2,780 newly simulated
development matches, excluding copied results. The memory runs,
isolated counterfactuals, cost runs and fixed replays are separate.
No final validation seeds were consumed. Further investment should
first isolate the repeated ranged stalls, the cost of high-percentile
decisions and the weak landing estimate. Additional winner-only
samples cannot resolve any of those causes.

### Conditional adoption decision

The user has conditionally adopted the E forecast candidate. The default AI
continues to use the D policy. E remains opt-in while its remaining combat,
landing, tail-latency and independent validation gaps are addressed. This
decision does not change the recorded measurements or declare the original
full-adoption criteria satisfied.

#### Default policy and follow-up

E is conditionally adopted as an opt-in policy. Normal gameplay uses D.
Set `AISettings.opponentForecast` to `true` to apply E's decisions.
The behavior and future-state prediction modules remain available to F
through `observeBehavior` and `createOpponentForecast`. Benchmark and
diagnostic entry points remain available for measuring those predictions
separately from the policy that consumes them.

A focused default-policy replay compared D at `91e5b105` with the
candidate on identical observations. Eight fixtures exercised both
seats across all five difficulty presets for up to 210 ticks each.
All 16,762 controller calls matched in keys, decision memory and RNG
state. Neither controller queued E forecast validations.

F should verify how prediction probabilities and landing constraints
affect decisions before any wider rollout. Landing time and position
accuracy and adaptation after behavior changes remain below target.
H should recheck noninferiority on independent seeds, including mirror
and nonmirror scores, character and map slices, ranged and Ninja
stagnation, timeouts, repeated-hit failures and recovery. It should
also recheck P95/P99 decision cost, input presentation latency and
long-session browser stability before reconsidering default activation.
The tables above retain the individual gate results and measured
regressions.

The bounded fixed-input cost screen used the existing four fixtures,
200 ticks per fixture and 12 measured orders after warm-up, with a
single pinned Node 22 worker. With `--candidate-off`, the paired
medians relative to D were −13.19% AI time, −5.85% decision P95,
−9.42% decision P99, and −15.23% total simulation time. No cost
regression appeared in this screen. These measurements cover the
default policy on the fixed observation tape.

```sh
node src/engine/ai-forecast-cost.mjs --baseline <D-checkout> --before <f67dcce2-checkout> --candidate-off
```
