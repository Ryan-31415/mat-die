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
disables diagnostic counters for throughput measurement. --dry-run prints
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
  simulated time, health, mana, decision/observation counters and, by default,
  action, clone and melee diagnostics.
- matches.csv: flat match rows and scalar player metrics.
- summary.csv / summary.json: per-player-perspective aggregates by difficulty,
  cross-difficulty only, difficulty/character, difficulty/map, and ordered
  difficulty pair. Character and map groups exclude same-difficulty opponents.
- metadata.json: schema version, source commit and dirty status, full AI
  settings, experiment configuration, runtime environment, total ticks and
  throughput. Written last; absence means the run is incomplete.

Win rate excludes draws from wins but includes them in the denominator;
score rate gives draws half a point. Same-difficulty groups naturally
average to a score rate of 50%. hitsPerAttempt is an engine diagnostic
ratio (can exceed one), not a probability. With diagnostics disabled
diagnosticGames is zero and aggregate diagnostic sums are placeholders;
hitsPerAttempt is null. Per-match elapsedMs is wall-clock time and
includes contention; aggregate wallMs includes worker startup and match
execution, not bundling, shutdown or result export. Throughput is not FPS.

## Validation and limits

The self-test compares 1- and 2-worker outputs excluding elapsedMs, checks
seat swapping, controller activity, combat activity and aggregate counts.
Vitest also checks output files and refusal to overwrite existing results.
These are smoke tests, not evidence of full-game parity or full-load speed.
A large run retains results in memory until export; no checkpoint/resume,
cross-version AI comparison, or per-decision profiling is implemented yet.
