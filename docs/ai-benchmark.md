# AI benchmark

Headless, seeded AI-vs-AI evaluation using the current game engine and the
same difficulty pipeline as ordinary gameplay. No alternate physics engine
or game-code patch is needed. Node worker threads run independent rounds.

## Usage

Install dependencies with the project's usual package manager (npm ci when
using the npm lockfile). Use a supported Node.js version for Vite.

```sh
npm run bench:ai -- --help
npm run bench:ai -- --preset smoke
npm run bench:ai -- --preset quick --workers 8
npm run bench:ai -- --difficulties hard,perfect --characters gladiator --maps default --seeds 3 --seconds 30 --workers 1 --profile-ai
npm run bench:ai -- --preset full --dry-run
npm run bench:ai -- --preset balance --dry-run
npm run bench:ai -- --preset balance-deep --seeds 3 --out benchmark-results/balance-3-seeds
npm run bench:ai -- --preset full --workers 8
npm run bench:ai -- --preset quick --seconds unlimited
npm run bench:ai -- --preset quick --seconds 0 --max-ticks 36000
npm run bench:ai -- --difficulties hard,perfect --characters scientist,rocketeer --maps default,volcano --seeds 5 --workers 4 --out benchmark-results/scientist
npm run test:bench:ai
```

| Preset | Difficulties | Characters | Maps | Seeds | Seconds | Matches with current roster |
| --- | --- | --- | --- | --- | --- | --- |
| smoke | easy, perfect | gladiator, archer | default | 1 | 3 | 20 |
| quick | all | gladiator, archer | default, volcano | 2 | 60 | 440 |
| standard | all | all | all | 1 | 60 | 12,750 |
| full | all | all | all | 10 | 60 | 127,500 |
| balance-quick | all | all | all | 1 | 60 | 2,250 |
| balance | all | all | all | 2 | 60 | 4,500 |
| balance-deep | all | all | all | 5 | 60 | 11,250 |

Preset lists of all IDs are loaded from the current source; counts may change.
Use --difficulties, --characters and --maps (comma-separated IDs), --seeds
(number of replicates), --seed (unsigned 32-bit master seed), --seconds,
--workers and --out to override defaults. Default preset is quick; default
workers is at most eight, based on available CPU parallelism. --no-diagnostics
disables diagnostic counters for throughput measurement. `--profile-ai` enables
optional AI pipeline CPU timing. Without the flag there is no timing instrumentation.
For latency comparisons, prefer `--workers 1` with matching seeds and hardware;
multiple workers introduce contention. `--seconds` accepts
1–600 seconds, `0`, or `unlimited` (both unlimited forms use the engine's
native no-time-limit mode). Unlimited matches end only on KO, including
simultaneous KO. They may never finish if neither player can defeat the other.
An optional `--max-ticks N` is accepted only for unlimited rounds; if the
round remains active at that tick it is recorded as `tick_limit`, with a
null winner, not a draw or a timeout. There is no implicit tick cap. --dry-run prints
the schedule size without running matches. Each run is limited to 250,000
matches; split bigger experiments across different master seeds.

## Experimental design

For N difficulty/character combinations, M maps and S seed replicates,
the schedule has N(N+1)MS matches. Each unordered agent pair (including
mirrors) plays twice with swapped seats. Independent AI seeds follow the
agent roles; an environment seed is held constant across each seat pair.

The three balance presets keep Standard's full roster, all difficulties, all
maps and other defaults, but only pair different characters at the same
difficulty. They differ only in the default seed count; `--seeds` overrides it.
With C selected characters, D difficulties, M maps and S seed replicates, the
schedule has C(C−1)DMS matches. Choose at least two characters with
`--characters`. The default `balance` preset reproduces the 4,500-match
schedule with the same roster and seed; matching outcomes also requires the
same engine revision. To benchmark a different checkout without merging
branches, install its dependencies and point `--source-root` at that checkout.
Seeds are reused across conditions deliberately for paired experiments.
A new round starts with fresh learning state; this does not measure
cross-round adaptation. Clones follow the engine's ordinary clone AI.
Timeouts use the game's existing absolute remaining-health rule. The
engine advances in fixed 60 Hz ticks, without waiting in real time.

Workers load the engine bundle once and receive batches of four matches.
The parent validates unique match IDs and restores schedule order.
Only match results, not per-tick state, are transferred. Worker failures
abort the run rather than silently losing matches.

## Outputs

The default output folder is benchmark-results/<timestamp>. An existing
output folder is never overwritten. Files:

- matches.jsonl: full match rows including side, AI seed, outcome, tick count,
  simulated time, health, health ratio, mana, decision/observation counters
  and, by default, action, clone, melee and damage attribution diagnostics.
  With `--profile-ai`, players additionally include `aiTiming` phase samples.
- matches.csv: flat match rows and scalar player metrics, including numeric
  leaves of nested diagnostics (e.g. `p1_actions_attack_uses`).
- summary.csv / summary.json: per-player-perspective aggregates by difficulty,
  cross-difficulty only, difficulty/character, difficulty/map, and ordered
  difficulty pair. Character and map groups exclude same-difficulty opponents.
  Balance presets also emit `balanceCharacter` (`difficulty/character`) and
  `balanceMatchup` (`difficulty/character/opponent`) rows. Each matchup is
  reported from both characters' perspectives; use one row per pair to count
  physical matches. The legacy cross-difficulty groups are unchanged.
- metadata.json: schema version, source commit and dirty status, full AI
  settings, experiment configuration, runtime environment, total ticks and
  throughput. Written last; absence means the run is incomplete.

Schema version 4 adds optional internal decision timing (see below); existing timing fields are preserved.
Schema version 3 adds optional `aiTiming` in match results, grouped AI timing
metrics in summaries, and bucket definitions in metadata. All schema version 2
fields are preserved. Schema version 2 adds `unfinished`, `completedGames`, `koGames`,
`timeoutGames`, `koWins`, `timeoutWins`, mean health ratio, mana and
simulated duration to summaries. Diagnostic numeric leaves are summed in
all summary groups, including actions, clone actions and melee geometry.
Totals and means of activity/HP metrics include observed portions of capped
rounds; they should not be interpreted as complete-round averages if any
rounds were capped. Win rate excludes draws from wins but includes them in
the denominator; score rate gives draws half a point. Both exclude unfinished
rounds and are null if there are no completed games. Same-difficulty groups naturally
average to a score rate of 50% when there are completed games. hitsPerAttempt is an engine diagnostic
ratio (can exceed one), not a probability. With diagnostics disabled
diagnosticGames is zero, legacy aggregate diagnostic sums are placeholders,
new diagnostic fields are omitted;
hitsPerAttempt is null. Per-match elapsedMs is wall-clock time and
includes contention; aggregate wallMs includes worker startup and match
execution, not bundling, shutdown or result export. Throughput is not FPS.

### AI decision timing (`--profile-ai`)

This is CPU wall-time **instrumentation**, not a test of strategic quality or
win rate. The normal deterministic 60 Hz simulation is not delayed. Timing
measurement has overhead and is affected by garbage collection, CPU load,
worker count, JIT warmup, and machine differences. The timings should not be
compared to unprofiled match elapsed time as if profiling were free.

Each player records:

- `step`: complete difficulty-controller update on each engine tick (including
  observation queues, inference, input scheduling and timing instrumentation).
- `perception`: taking a new sampled observation and scheduling its arrival.
- `learning`: consuming ready observations and updating the opponent model.
- `frame`: preparing the prediction frame and resolving traits for a decision.
- `decision`: `decideAI` strategy evaluation itself, excluding frame preparation.
- `input`: converting the decision to delayed/precision-controlled inputs.

Every phase has sample count, total milliseconds, mean and maximum. Only
`step` and `decision` additionally have approximate p50/p95/p99 values, in
`...P95UpperMs`-style fields. Those are **upper boundaries of logarithmic
histogram buckets**, not exact percentiles. The first 64 buckets have upper
bounds `0.002 * 1.25^i` ms for indices 0–63; one final overflow bucket
stores larger times. A percentile in the overflow bucket is `null`. Raw
mergeable histograms are stored under each player's `aiTiming` in
`matches.jsonl`, not expanded in `matches.csv`. The grouped summary merges
those histograms across *all* samples before calculating its percentiles; it
does not average match-level percentiles. For example:

- `aiDecisionCalls`, `aiDecisionTotalMs`, `aiDecisionMeanMs`,
  `aiDecisionP95UpperMs` and `aiDecisionP99UpperMs` measure per-decision cost.
- `aiStepCalls`, `aiStepMeanMs` and `aiStepP95UpperMs` measure the cost
  of the entire AI update per engine tick, including ticks without decisions.
- `aiDecisionsPerSimSecond`, `aiDecisionMsPerSimSecond`, and
  `aiStepMsPerSimSecond` normalize call frequency and CPU wall time by
  simulated game duration, so difficulties with different decision frequencies
  can be compared. `aiDecisionShareOfStep` estimates the portion of timed
  controller work spent inside `decideAI` (instrumentation overhead makes it
  approximate).
- `profiledGames` counts player-games contributing timing samples.

For investigating the expensive `perfect` AI, run a small controlled experiment
with `--difficulties hard,perfect --profile-ai --workers 1` and compare the
`decision`, `frame`, and `step` phases. The AI can make decisions at
*different rates* per difficulty, so also compare calls per simulated second
and total milliseconds per simulated second. Profiling does not change RNG
calls or player inputs; the self-test checks outcomes with and without it.

### Internal decision timing (`--profile-ai-internal`)

This flag implies `--profile-ai` and adds timing inside `decideAI`. Ordinary
`--profile-ai` retains the original coarse phases. For example:

```sh
npm run bench:ai -- --difficulties expert,perfect --characters scientist --maps volcano --seeds 2 --seed 731 --seconds 30 --workers 1 --profile-ai-internal
npm run bench:ai -- --difficulties hard,perfect --characters ninja --maps wasteland --seeds 2 --seed 731 --seconds 30 --workers 1 --profile-ai-internal
```

Top-level internal phases (one sample per executed section):
- `goal`: navigation goal/strategy selection.
- `opponentForecast`: initial opponent trajectory and target samples.
- `movementSelection`: initial candidates, movement selection and Archer shot alternatives.
- `combatSelection`: attack/skill/ultimate proposal generation via `chooseCombat`.
- `combatCoupling`: proposal re-evaluation, survival alternatives and final risk.
- `finalization`: key mapping, memory updates and optional position diagnostics.

Nested candidate phases (one sample per invocation of `evaluate`, including
initial movement, combat proposals and final risk re-evaluation):
- `candidateEvaluation`: inclusive full candidate evaluation.
- `candidateMotion`: summed forecast-step movement/platform simulation, including lava check.
- `candidateThreat`: summed non-projectile risk evaluation (opponent, zones,
  lightning, pools, melee hitboxes and counter opportunities).
- `candidateProjectile`: summed projectile loop (guided motion, collision and risk).
- `candidateBenefit`: summed risk adjustment and offensive/recovery benefit scoring.

The four candidate subphases sum durations across forecast steps **within one
candidate**, not across an entire decision. A phase with no work can be zero.
Candidate initialization, final scoring and measurement overhead are not
included in these four subphases. Early returns may skip top-level phases.
Parent timings include child work and instrumentation; **do not add parent
and child totals**. Target lookups performed during combat are included in their
calling phase, not in the initial opponent forecast phase. Internal phases are
not an exhaustive partition of decision time.

All internal phases export counts, total/mean/max time and merged approximate
p50/p95/p99 upper bounds using the existing histogram scheme. Summary adds
`ai<Phase>MsPerSimSecond` and `ai<Phase>CallsPerSimSecond`, e.g.
`aiCandidateProjectileMsPerSimSecond`. Match CSV includes scalar fields;
JSONL retains the histograms. Metadata records `internalEnabled` and phase names.

Detailed timing uses multiple clock reads inside each forecast step and may
substantially inflate parent timings; use it to locate expensive sections,
not as a direct replacement for coarse or unprofiled latency measurements.
Compare runs with the same flag, seeds, machine and worker count. Profiling
does not intentionally change the strategy, RNG draws or input scheduling.

### Damage metrics (per player)

- `receivedDamage`: actual HP lost, capped at the remaining HP.
- `damageByKind`: actual HP loss by delivery mechanism (direct, zone, burn,
  poison, environment, self).
- `damageByOrigin`: actual HP loss by source ownership (opponent, self,
  environment, unattributed). Its sum equals receivedDamage up to floating
  point rounding. Ownerless burn in the current engine is lava burn.
- `environmentDamage`: actual HP loss from map hazards including lava burn.
- `environmentBurnDamage`: the lava burn component of environmentDamage.
- `environmentImpactDamage`: the existing engine's direct environment
  impact counter before overkill clipping, excluding subsequent burn.
- `cloneDamageReceived`: actual HP loss of owned clones, separate from the
  main player's HP accounting.
- Existing directDamage and effectiveDamage retain their original definitions;
  directDamage is not necessarily clipped to the target's remaining HP.

Nested JSON fields are flattened with underscore-separated names in CSV and
summary aggregates. Damage kind and origin are two views of the same HP loss,
not additive across views.

## Validation and limits

The self-test compares 1- and 2-worker outputs excluding elapsedMs, checks
seat swapping, controller activity, combat activity and aggregate counts,
then verifies that enabling profiling preserves deterministic match outcomes
and that timing sample counts agree with AI activity counters.
Vitest also checks output files and refusal to overwrite existing results.
These are smoke tests, not evidence of full-game parity or full-load speed.
A large run retains results in memory until export; no checkpoint/resume or
cross-version AI comparison is implemented. Profiling stores compact per-match
histograms (not raw timing samples), but increases worker CPU work, output size
and in-memory results. Short, single-worker runs are recommended for latency.
