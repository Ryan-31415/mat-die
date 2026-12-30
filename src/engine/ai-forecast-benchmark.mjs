// Fixed-input position comparison. Labels are joined after both predictors run.
import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { build } from 'esbuild';
import { bundleEngine, loadEngine, root, sha256 } from './ai-benchmark/bundle.mjs';
import { seedFor } from './ai-benchmark/schedule.mjs';

const { values } = parseArgs({ options: {
  baseline: { type: 'string' }, out: { type: 'string' }, games: { type: 'string', default: '100' },
  seed: { type: 'string', default: '41027193' },
} });
assert(values.baseline && values.out, 'Pass --baseline <D checkout> --out <directory>');
const games = Number(values.games), seed = Number(values.seed);
assert(Number.isInteger(games) && games > 0 && games % 2 === 0 && Number.isInteger(seed) && seed >= 0 && seed <= 0xffffffff);

async function bundle(sourceRoot, exports) {
  const source = (await build({ stdin: { contents: exports, resolveDir: sourceRoot, loader: 'ts' },
    bundle: true, write: false, platform: 'node', format: 'cjs', alias: { '@': resolve(sourceRoot, 'src') },
  })).outputFiles[0].text;
  return { api: loadEngine(source), hash: sha256(source) };
}
const [engineBundle, baseline, candidate] = await Promise.all([
  bundleEngine(resolve(values.baseline)),
  bundle(resolve(values.baseline), "export * from './src/ai/difficulty/learning'; export { stepDifficulty, createDifficultyRuntime, createDifficultySession } from './src/ai/difficulty/difficulty';"),
  bundle(root, [
    "export * from './src/ai/prediction/opponentForecast';",
    "export * from './src/ai/prediction/opponentBehavior';",
    "export * from './src/ai/observation/perception';",
    "export { PLAYER_SIZE } from './src/types/game';",
    "export { updatePlayer } from './src/engine/round/player';",
    "export { createRoundScheduler } from './src/engine/round/scheduler';",
    "export { createCombatDiagnostics } from './src/ai/diagnostics';",
  ].join('\n')),
]);
const engine = loadEngine(engineBundle);
const E = candidate.api, D = baseline.api;
const params = engine.createAISettings('perfect').parameters;
const horizons = [6, 18, 36, 72, 120];
const roster = Object.values(engine.CHARACTERS), maps = Object.keys(engine.MAPS);
const rows = [];
const fixtures = roster.flatMap((a, index) =>
  maps.flatMap((mapId, mapIndex) => {
    // Offset the pairing order across maps. Include mirrors while rotating
    // through the roster before evaluating more seeds on the same fixture.
    const opponents = Array.from({ length: roster.length }, (_, offset) => roster[(index + mapIndex + offset) % roster.length]);
    return opponents.map((b, offset) => ({ a, b, mapId, order: offset * maps.length * roster.length + index * maps.length + mapIndex }))
      .filter(fixture => fixture.a.id <= fixture.b.id);
  })).sort((a, b) => a.order - b.order);
// Spread the first blocks across maps and include both mirrors and nonmirrors.
const schedule = maps.map(mapId => fixtures.filter(fixture => fixture.mapId === mapId));
const abilities = [['attack', 'shift'], ['skill', 'enter'], ['ultimate', 'backslash']];
function probeReadiness(state, kind, key) {
  const runtime = { random: engine.createSeededEngineRandom(1) };
  const scheduler = E.createRoundScheduler(runtime);
  const diagnostics = E.createCombatDiagnostics();
  const [opponent, player] = state.players;
  const next = E.updatePlayer({ runtime, scheduler }, state.now + engine.LOGIC_TICK_MS, state.isOvertime,
    player, { ...engine.EMPTY_INPUT, [key]: true }, engine.LOGIC_TICK_MS, opponent, state.hazardZones, state.platforms, diagnostics).player;
  if (kind === 'skill' && player.character.id === 'gladiator') return next.isShielding;
  if (kind === 'skill' && player.character.id === 'scientist') return next.isChargingSkill;
  return diagnostics.actions[1][kind].uses > 0;
}
const issued = Object.fromEntries(horizons.map(horizon => [horizon, 0]));
for (let game = 0; game < games; game++) {
  const block = Math.floor(game / 2);
  const environmentSeed = seedFor(seed, block, 0);
  const mapFixtures = schedule[block % maps.length];
  const fixture = mapFixtures[Math.floor(block / maps.length) % mapFixtures.length];
  const [a, b] = game % 2 ? [fixture.b, fixture.a] : [fixture.a, fixture.b];
  const { mapId } = fixture;
  let model = D.createOpponentModel(), behavior, perception = E.createPerceptionMemory();
  const settings = engine.createAISettings('perfect');
  let left = D.createDifficultyRuntime(D.createDifficultySession(seedFor(seed, block, game % 2 ? 2 : 1)));
  let right = D.createDifficultyRuntime(D.createDifficultySession(seedFor(seed, block, game % 2 ? 1 : 2)));
  const pending = new Map();
  let tick = 0;
  let grounded = false;
  const positions = [];
  const landings = [], abilityEvents = new Map(abilities.map(([kind]) => [kind, []]));
  const useCounts = new Map();
  const observe = raw => {
    left = D.stepDifficulty(raw, settings, left, 1);
    const now = raw.now;
    const sample = E.perceiveWorld(raw, params, perception, now, () => 0.5, 1);
    perception = sample.memory;
    const { world } = sample, [self, enemy] = world.players;
    positions[tick] = enemy.x;
    model = D.observeOpponent(model, enemy, self, now, params.learningOptions);
    behavior = E.observeBehavior(behavior, world, self, enemy, params.learningOptions);
    const forecast = E.createOpponentForecast({ world, forecasts: params.forecasts }, self, enemy, behavior, 1, params.learningOptions.halfLifeMs, 0);
    if (tick % 12 === 0) {
      const landing = enemy.isGrounded ? null : forecast.landingMs;
      const action = { origin: enemy.x, toward: enemy.x < self.x ? 1 : -1, probabilities: forecast.movementProbabilities(50) };
      const ability = abilities.map(([kind, key]) => ({ kind, key, output: forecast.ability(kind) }));
      for (const horizon of horizons) {
        const ms = horizon * engine.LOGIC_TICK_MS;
        const target = tick + horizon;
        const pendingRows = pending.get(target) ?? [];
        pendingRows.push({ horizon, observedTick: tick, observationTime: now, prediction: forecast.at(ms), landing, airborne: !enemy.isGrounded, ability, action,
          d: D.predictOpponent(model, enemy, ms / 1000, world.platforms, now, true),
          stationary: { x: enemy.x, y: enemy.y } });
        pending.set(target, pendingRows);
        issued[horizon]++;
      }
    }
    behavior = E.rememberPositionForecast(behavior, now, params.forecasts.opponent.horizonMs,
      params.learningOptions.sampleIntervalMs,
      ms => forecast.at(ms).representative);
    return left.keys;
  };
  const match = engine.createMatch({ players: [a, b], mapId, seed: environmentSeed,
    startTime: 10_000, collectDiagnostics: true, gameMode: 'multi', roundTimeLimit: 60, maxRounds: 1, runtime: { controllers: {
      1: observe, 2: raw => {
        right = D.stepDifficulty(raw, settings, right, 2);
        return right.keys;
      },
    } } });
  for (; tick < 3600 && match.progress.matchWinner === null;) {
    match.step(engine.EMPTY_INPUT);
    tick++;
    const state = match.round.state;
    const actual = state.players[1];
    if (actual.isGrounded && !grounded) landings.push(tick);
    grounded = actual.isGrounded;
    for (const [kind] of abilities) {
      const name = kind === 'skill' && actual.character.id === 'gladiator' ? 'defense' : kind;
      const count = state.diagnostics.actions[1][name].uses;
      if (count > (useCounts.get(kind) ?? 0)) abilityEvents.get(kind).push(tick);
      useCounts.set(kind, count);
    }
    const score = point => {
      const x = Math.abs(point.x - actual.x), y = Math.abs(point.y - actual.y);
      const distance = Math.hypot(x, y);
      return { x, y, distance, hit: distance <= E.PLAYER_SIZE / 2 };
    };
    for (const { horizon, observedTick, observationTime, prediction, d, stationary, landing, airborne, ability, action } of pending.get(tick) ?? []) {
      const ms = horizon * engine.LOGIC_TICK_MS;
      const landingTick = airborne ? landings.find(at => at > observedTick) : undefined;
      const moved = positions[observedTick + 3] - action.origin;
      assert(Number.isFinite(moved), "Missing 50 ms movement label");
      const observedAction = Math.abs(moved) < 1.25 ? 1 : Math.sign(moved) === action.toward ? 0 : 2;
      const actionBrier = action.probabilities.reduce((loss, p, index) => loss + (p - Number(index === observedAction)) ** 2, 0);
      const nextLanding = landingTick === undefined ? null : (landingTick - observedTick) * engine.LOGIC_TICK_MS;
      const abilityScores = Object.fromEntries(ability.map(({kind, key, output}) => {
        const bins = horizon / 6;
        const first = abilityEvents.get(kind).find(at => at > observedTick);
        const label = first === undefined ? bins : Math.floor((first - observedTick - 1) / 6);
        const forecast = output.activationProbability.slice(0, bins);
        forecast.push(1 - forecast.reduce((a, b) => a + b, 0));
        const ready = Number(probeReadiness(state, kind, key));
        return [kind, {
          ready: (output.readyProbability[bins] - ready) ** 2,
          readyBaseline: (Number(output.currentReady) - ready) ** 2,
          timing: forecast.reduce((loss, p, index) => loss + (p - Number(label === index)) ** 2, 0),
          timingNoUse: label === bins ? 0 : 2,
        }];
      }));
      const { minX, maxX, minY, maxY } = prediction.bounds;
      // Energy score for the entire weighted sample. Widening the envelope
      // alone cannot improve this proper distributional loss.
      const energy = prediction.points.reduce((sum, p) => sum + p.weight * (score(p).distance -
        0.5 * prediction.points.reduce((total, q) => total + q.weight * Math.hypot(p.x - q.x, p.y - q.y), 0)), 0);
      rows.push({ game, block, mapId, environmentSeed, a: a.id, b: b.id, tick, observedTick, observationTime, horizon,
        d: { ...score(d), confidence: d.confidence },
        e: { ...score(prediction.representative), confidence: prediction.hitProbability },
        primary: score(prediction.primary), stationary: score(stationary), abilityScores, actionBrier,
        landing: airborne ? { predicted: landing !== null && landing <= ms + 1e-7 ? landing : null, actual: nextLanding } : null,
        distribution: {
          energy, covered: actual.x >= minX && actual.x <= maxX && actual.y >= minY && actual.y <= maxY,
          width: maxX - minX, height: maxY - minY,
          nearest: Math.min(...prediction.points.map(point => score(point).distance)),
          unresolvedProbability: prediction.unresolvedProbability,
        } });
    }
    pending.delete(tick);
  }
}
const summarize = (observations, key) => {
  if (!observations.length) return null;
  const scored = observations.map(r => r[key]);
  const distances = scored.map(r => r.distance).sort((a, b) => a - b);
  const bins = Map.groupBy(scored.filter(row => row.confidence !== undefined), r => Math.min(9, Math.floor(r.confidence * 10)));
  const calibrationError = [...bins.values()].reduce((n, bin) =>
    n + Math.abs(bin.reduce((sum, r) => sum + Number(r.hit) - r.confidence, 0)), 0) / scored.length;
  const brier = bins.size ? scored.reduce((sum, row) => sum + (Number(row.hit) - row.confidence) ** 2, 0) / scored.length : null;
  return { brier, mean: distances.reduce((a, b) => a + b, 0) / distances.length,
    p95: distances[Math.ceil(distances.length * 0.95) - 1], calibrationError: bins.size ? calibrationError : null,
    meanX: observations.reduce((n, row) => n + row[key].x, 0) / observations.length,
    meanY: observations.reduce((n, row) => n + row[key].y, 0) / observations.length };
};
function pairedMeanInterval(observations, reference) {
  const blocks = [...Map.groupBy(observations, row => row.block).values()]
    .map(block => block.reduce((sum, row) => sum + row.e.distance - row[reference].distance, 0) / block.length);
  if (blocks.length < 2) return null;
  const scores = Array.from({ length: 10000 }, (_, i) => {
    let sum = 0;
    for (let j = 0; j < blocks.length; j++) sum += blocks[seedFor(seed, i * blocks.length + j, 3) % blocks.length];
    return sum / blocks.length;
  }).sort((a, b) => a - b);
  return [scores[250], scores[9749]];
}
const summary = { seed, games, node: process.version, engine: sha256(engineBundle), baseline: baseline.hash, candidate: candidate.hash,
  horizons: horizons.map(horizon => {
    const subset = rows.filter(r => r.horizon === horizon);
    const blocks = [...Map.groupBy(subset, row => row.block).values()];
    const blockMean = key => blocks.length ? blocks.reduce((sum, rows) => sum +
      rows.reduce((n, row) => n + row[key].distance, 0) / rows.length, 0) / blocks.length : null;
    const reference = horizon >= 36 ? 'stationary' : 'd';
    const d = summarize(subset, 'd'), e = summarize(subset, 'e'), stationary = summarize(subset, 'stationary');
    const control = reference === 'd' ? d : stationary;
    const blockMeanE = blockMean('e');
    const landing = subset.flatMap(row => row.landing ? [row.landing] : []);
    const pairedLandings = landing.filter(row => row.predicted !== null && row.actual !== null);
    const mean = (items, score) => items.length ? items.reduce((sum, row) => sum + score(row), 0) / items.length : null;
    return { ms: Math.round(horizon * engine.LOGIC_TICK_MS), cases: subset.length, censored: issued[horizon] - subset.length,
      d, e, stationary,
      comparison: { reference, meanDelta: e ? e.mean - control.mean : null,
        p95Delta: e ? e.p95 - control.p95 : null,
        blockMeanDelta: e ? blockMeanE - blockMean(reference) : null,
        pairedMeanDelta95: pairedMeanInterval(subset, reference) },
      primary: summarize(subset, 'primary'),
      distribution: {
        energy: mean(subset, row => row.distribution.energy),
        coverage: mean(subset, row => Number(row.distribution.covered)),
        width: mean(subset, row => row.distribution.width),
        height: mean(subset, row => row.distribution.height),
        nearest: mean(subset, row => row.distribution.nearest),
      },
      landing: { airborne: landing.length, matched: pairedLandings.length,
        meanMs: mean(pairedLandings, row => Math.abs(row.predicted - row.actual)),
        missed: landing.filter(row => row.actual !== null && row.predicted === null).length,
        falsePositive: landing.filter(row => row.actual === null && row.predicted !== null).length },
      action: { brier50ms: mean(subset, row => row.actionBrier), uniformBrier: 2 / 3 },
      abilities: Object.fromEntries(abilities.map(([kind]) => [kind, Object.fromEntries(
        ['ready', 'readyBaseline', 'timing', 'timingNoUse'].map(metric => [metric, subset.length ?
          subset.reduce((total, row) => total + row.abilityScores[kind][metric], 0) / subset.length : null]))])),
      blockMean: { d: blockMean('d'), e: blockMeanE, stationary: blockMean('stationary') },
      pairedMeanDelta95: pairedMeanInterval(subset, 'd') };
  }) };
mkdirSync(values.out, { recursive: true });
writeFileSync(join(values.out, 'summary.json'), JSON.stringify(summary, null, 2) + '\n');
writeFileSync(join(values.out, 'observations.jsonl'), rows.map(row => JSON.stringify(row)).join('\n') + '\n');
console.log(JSON.stringify(summary, null, 2));
