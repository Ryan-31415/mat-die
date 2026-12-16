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
npm run bench:ai -- --preset full --dry-run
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

Preset lists of all IDs are loaded from the current source; counts may change.
Use --difficulties, --characters and --maps (comma-separated IDs), --seeds
(number of replicates), --seed (unsigned 32-bit master seed), --seconds,
--workers and --out to override defaults. Default preset is quick; default
workers is at most eight, based on available CPU parallelism. --no-diagnostics
disables diagnostic counters for throughput measurement. `--seconds` accepts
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
- matches.csv: flat match rows and scalar player metrics, including numeric
  leaves of nested diagnostics (e.g. `p1_actions_attack_uses`).
- summary.csv / summary.json: per-player-perspective aggregates by difficulty,
  cross-difficulty only, difficulty/character, difficulty/map, and ordered
  difficulty pair. Character and map groups exclude same-difficulty opponents.
- metadata.json: schema version, source commit and dirty status, full AI
  settings, experiment configuration, runtime environment, total ticks and
  throughput. Written last; absence means the run is incomplete.

Schema version 2 adds `unfinished`, `completedGames`, `koGames`,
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
seat swapping, controller activity, combat activity and aggregate counts.
Vitest also checks output files and refusal to overwrite existing results.
These are smoke tests, not evidence of full-game parity or full-load speed.
A large run retains results in memory until export; no checkpoint/resume,
cross-version AI comparison, or per-decision profiling is implemented yet.
