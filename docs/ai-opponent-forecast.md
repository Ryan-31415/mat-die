# Opponent forecast candidate

The opponent forecast runs in the shared difficulty controller after an observation reaches the reaction queue. Prediction uses the perceived world and bounded observation history. It adds no random draws and does not receive future inputs, hidden engine state, or diagnostic labels.

The candidate exposes movement branches and remaining probability mass, sampled position bounds, landing time, movement phase, and ability readiness and activation probabilities. The position bounds cover the sampled branches. The representative point is a weighted estimate, while the primary path and landing distribution describe individual simulations. Ability readiness is separate from the probability of using an ability. Per-frame results are shared by movement and combat evaluation. Immediate threats still use the existing short-term policy. The first tick uses D targeting. E gradually influences subsequent targets, with influence tapering to zero by 600 ms.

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

The fixed-input runner uses D-versus-D observations and scores both position predictors against the same later state. It reports horizontal and vertical mean error, mean distance, P95, and a game-block interval for the difference in mean distance. It scores the representative position, the primary physical path and a stationary baseline. The physical path scores should be read separately from live policy results.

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
