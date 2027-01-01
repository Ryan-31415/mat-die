// Headless match construction and execution, including cross-version
// controllers, behavioral counters and optional input recording for replays.
import assert from 'node:assert/strict';
import { performance } from 'node:perf_hooks';
import { createAITimingCollector } from './profile.mjs';
import { createBehaviorTracker, behaviorSummary, recordBehavior } from './behavior.mjs';

import { createMatchStagnation, recordMatchStagnation, matchStagnationSummary } from './stagnation.mjs';

export const MATCH_START_TIME = 10_000;

// Every key the difficulty controller may drive, across both alias layouts.
const BEHAVIOR_KEYS = ['a', 'd', 'w', 's', 'f', 'g', 'h',
  'arrowLeft', 'arrowRight', 'arrowUp', 'arrowDown', 'enter', 'shift', 'backslash'];
const ALL_KEYS_FALSE = keys => BEHAVIOR_KEYS.every(key => !keys[key]);

function controller(engine, side, agent, timing, trace, versions, behavior, detail) {
  const api = agent.version && versions ? versions[agent.version] : engine;
  const settings = engine.createAISettings(agent.difficulty);
  if (agent.tacticalFailure) settings.tacticalFailure = agent.tacticalFailure;
  if (agent.futureTactics) settings.futureTactics = true;
  if (agent.opponentForecast) settings.opponentForecast = true;
  return {
    initial: () => api.createDifficultyRuntime(api.createDifficultySession(agent.seed)),
    reset: previous => api.createDifficultyRuntime(previous.session),
    step(world, previous) {
      const started = timing ? performance.now() : 0;
      const diagnose = trace ? decision => trace.decisions.push({ side, decision }) : undefined;
      const observer = detail?.observer(side, previous.decisionsMade);
      const state = api.stepDifficulty(world, settings, previous, side, diagnose, timing?.record, timing?.internalRecord, observer);
      if (observer) observer('input', { result: 'engine-keys', keys: state.keys });
      if (timing) timing.record('step', performance.now() - started);
      if (behavior) {
        recordBehavior(behavior.tracker, state, state.keys, world.now);
        if (behavior.inputs) behavior.inputs.push(BEHAVIOR_KEYS.map(key => state.keys[key] ? 1 : 0));
      }
      return { keys: state.keys, state };
    },
  };
}

/** Adapter so each side's clones follow their own AI version in versus runs. */
function cloneController(api, side) {
  const frames = new WeakMap();
  return {
    initial: () => api.createOpponentModel(),
    reset: previous => api.resetObservation(previous),
    observe: (world, previous) => api.observeOpponent(previous, world.players[side === 1 ? 1 : 0], world.players[side - 1], world.now),
    decide: (world, clone, model, memory) => {
      let frame = frames.get(world);
      if (!frame) { frame = api.prepareAIFrame(world); frames.set(world, frame); }
      return api.decideAI(frame, clone, model, memory);
    },
  };
}

export function createMatch(engine, job, timing, trace, versions, detail, recordCloneInput) {
  const { p1, p2, map, environmentSeed, seconds, diagnostics, maxTicks } = job;
  const random = trace && engine.createSeededEngineRandom(environmentSeed);
  const behavior = { tracker: [createBehaviorTracker(), createBehaviorTracker()], ...(job.replay ? { inputs: [[], []] } : {}) };
  const config = {
    players: [engine.CHARACTERS[p1.character], engine.CHARACTERS[p2.character]],
    gameMode: 'multi', mapId: map, roundTimeLimit: seconds,
    seed: environmentSeed, startTime: MATCH_START_TIME, collectDiagnostics: diagnostics,
    runtime: {
      ...(detail && { combatEvidence: detail.combatObserver }),
      ...(recordCloneInput && { recordCloneInput }),
      controllers: {
        1: controller(engine, 1, p1, timing?.[0], trace, versions, { tracker: behavior.tracker[0], inputs: behavior.inputs?.[0] }, detail),
        2: controller(engine, 2, p2, timing?.[1], trace, versions, { tracker: behavior.tracker[1], inputs: behavior.inputs?.[1] }, detail),
      },
      ...(trace && { random(...args) {
        const value = random(...args);
        trace.random.push([...args, value]);
        return value;
      } }),
      ...(versions && {
        cloneControllers: {
          1: cloneController(p1.version ? versions[p1.version] : engine, 1),
          2: cloneController(p2.version ? versions[p2.version] : engine, 2),
        },
      }),
    },
  };
  const match = job.maxRounds ? engine.createMatch({ ...config, maxRounds: job.maxRounds }) : undefined;
  const game = match?.round ?? engine.createRound(config);
  const limit = seconds === 0 ? (maxTicks ?? Infinity) : Math.ceil(seconds * 1000 / engine.LOGIC_TICK_MS) + 2;
  return { game, match, limit, behavior };
}

/** Two players, fourteen alias bits per tick, packed little-endian into bytes. */
export function packInputs(inputs) {
  const bytes = Buffer.alloc(Math.ceil(inputs.length * 14 / 8));
  let bit = 0;
  for (const tick of inputs) {
    for (const value of tick) {
      if (value) bytes[bit >> 3] |= 1 << (bit & 7);
      bit++;
    }
  }
  return bytes.toString('base64');
}

export function unpackInputs(packed, ticks) {
  const bytes = Buffer.from(packed, 'base64');
  const inputs = [];
  let bit = 0;
  for (let tick = 0; tick < ticks; tick++) {
    const row = [];
    for (let key = 0; key < 14; key++) {
      row.push((bytes[bit >> 3] >> (bit & 7)) & 1);
      bit++;
    }
    inputs.push(row);
  }
  return inputs;
}

function runMatch(engine, job, versions, detail) {
  if (job.maxRounds) {
    assert(job.seconds > 0 && !job.replay && !job.profileAI && !detail, 'Multi-round jobs require finite rounds without single-round diagnostics');
    const { game, match } = createMatch(engine, job, null, undefined, versions);
    const started = performance.now();
    let ticks = 0;
    const rounds = [];
    while (match.progress.matchWinner === null) {
      const events = match.step(engine.EMPTY_INPUT);
      ticks++;
      if (events.some(event => event.type === 'roundEnded')) {
        rounds.push({ winner: game.state.roundWinner, ticks: game.tick, overtime: game.state.isOvertime });
        match.advanceRound();
      }
      assert(ticks <= (job.maxRounds + 1) * (Math.ceil(Math.max(job.seconds, 30) * 1000 / engine.LOGIC_TICK_MS) + 2));
    }
    return { ...job, winner: match.progress.matchWinner, scores: match.progress.scores, rounds, ticks,
      simulatedMs: game.state.now - MATCH_START_TIME, elapsedMs: performance.now() - started };
  }
  const { seconds, maxTicks, profileAI, profileAIInternal, rawDecision } = job;
  const timing = profileAI ? [createAITimingCollector(profileAIInternal), createAITimingCollector(profileAIInternal)] : null;
  const samples = rawDecision ? timing.map(collector => {
    const values = new Float64Array(seconds
      ? Math.ceil(seconds * 1000 / engine.LOGIC_TICK_MS) + 2 : maxTicks);
    let count = 0;
    const record = collector.record;
    collector.record = (phase, durationMs) => {
      if (phase === 'decision') {
        if (count === values.length) throw new Error('Decision sample buffer exhausted');
        values[count++] = durationMs;
      }
      record(phase, durationMs);
    };
    return () => Array.from(values.subarray(0, count));
  }) : null;
  const clones = detail ? {} : undefined;
  const { game, limit, behavior } = createMatch(engine, job, timing, undefined, versions, detail, clones && ((id, keys) => {
    // The engine increments tick before simulation; replay input arrays are zero-based.
    const records = clones[game.tick - 1] ??= {};
    records[id] = BEHAVIOR_KEYS.reduce((mask, key, bit) => keys[key] ? mask | 1 << bit : mask, 0);
  }));
  const started = performance.now();
  const stagnation = createMatchStagnation(game.state, job.stagnationV2 ? engine.benchmarkPosition : undefined);
  while (game.state.isRoundActive && game.tick < limit) {
    const before = detail ? game.state : undefined;
    detail?.begin(game.tick + 1);
    game.step(engine.EMPTY_INPUT);
    detail?.end(before, game.state);
    recordMatchStagnation(stagnation, game.state);
  }
  const elapsedMs = performance.now() - started;
  const state = game.state;
  const capped = seconds === 0 && maxTicks != null && game.tick >= maxTicks && state.isRoundActive;
  assert(capped ? state.roundWinner === null : [1, 2, 'draw'].includes(state.roundWinner), 'Round did not terminate: ' + job.id);
  const stats = state.diagnostics;
  const players = state.players.map((p, i) => {
    const ai = state.evaluationState.controllers[i + 1];
    assert(ai && ai.observationsTaken > 0, 'Missing controller observations: ' + job.id);
    const agent = i === 0 ? job.p1 : job.p2;
    const result = {
      health: p.health, maxHealth: p.maxHealth, healthRatio: p.health / p.maxHealth, mana: p.mana,
      decisions: ai.decisionsMade, observations: ai.observationsTaken,
      ...(agent.version ? { version: agent.version } : {}),
      behavior: behaviorSummary(behavior.tracker[i]),
      ...(ai.memory?.stagnation ? { stagnation: {
        stagnationCount: ai.memory.stagnation.count, stagnationMs: ai.memory.stagnation.totalMs,
        stagnationRate: ai.memory.stagnation.totalMs / Math.max(1, ai.activeTime),
        longestStagnationMs: ai.memory.stagnation.longestMs,
        staticStagnationMs: ai.memory.stagnation.staticMs, dynamicStagnationMs: ai.memory.stagnation.dynamicMs,
        strategicWaitMs: ai.memory.stagnation.strategicMs, resolutionAttempts: ai.memory.stagnation.attempts,
        resolvedStagnations: ai.memory.stagnation.resolved,
        resolutionRate: ai.memory.stagnation.resolved / Math.max(1, ai.memory.stagnation.attempts),
        ...(ai.memory.stagnation.appliedAttempts !== undefined ? {
          appliedResolutionAttempts: ai.memory.stagnation.appliedAttempts,
          appliedResolvedStagnations: ai.memory.stagnation.appliedResolved ?? 0,
          appliedResolutionRate: ai.memory.stagnation.appliedAttempts ? (ai.memory.stagnation.appliedResolved ?? 0) / ai.memory.stagnation.appliedAttempts : null,
        } : {}),
      } } : {}),
      ...(timing ? { aiTiming: timing[i].snapshot() } : {}),
      ...(samples ? { decisionSamplesMs: samples[i]() } : {}),
      ...(stats ? {
        attempts: stats.attempts[i], hits: stats.hits[i],
        directDamage: stats.directDamage[i], effectiveDamage: stats.effectiveDamage[i],
        receivedDamage: stats.receivedDamage[i], healing: stats.healing[i],
        environmentDamage: stats.damageByOrigin.environment[i],
        environmentImpactDamage: stats.environmentDamage[i],
        environmentBurnDamage: stats.damageByOrigin.environment[i] - stats.damageByKind.environment[i],
        cloneDamageReceived: stats.cloneDamage[i],
        damageByKind: Object.fromEntries(Object.entries(stats.damageByKind).map(([key, values]) => [key, values[i]])),
        damageByOrigin: Object.fromEntries(Object.entries(stats.damageByOrigin).map(([key, values]) => [key, values[i]])),
        actions: stats.actions[i], cloneActions: stats.cloneActions[i],
        meleeGeometry: stats.meleeGeometry[i],
        attackDeliveries: stats.attackDeliveries[i],
        abilityTicks: stats.abilityTicks[i], statusTicks: stats.statusTicks[i],
        statusApplications: stats.statusApplications[i],
        buffDamageDealt: stats.buffDamageDealt[i], cloneTicks: stats.cloneTicks[i],
        damageMitigated: stats.damageMitigated[i], frozenBonusDamage: stats.frozenBonusDamage[i],
      } : {}),
    };
    assert(Object.values(flattenNumbers(result)).every(Number.isFinite), 'Nonfinite result: ' + job.id);
    return result;
  });
  return {
    ...job, winner: state.roundWinner,
    termination: capped ? 'tick_limit' : state.players.some(p => p.health <= 0) ? 'ko' : 'timeout',
    ticks: game.tick, simulatedMs: state.now - MATCH_START_TIME, elapsedMs, players,
    ...(stagnation ? { stagnation: matchStagnationSummary(stagnation) } : {}),
    ...(job.replay ? { replay: { ticks: behavior.inputs[0].length,
      p1Inputs: packInputs(behavior.inputs[0]), p2Inputs: packInputs(behavior.inputs[1]), ...(clones && { cloneInputs: clones }) } } : {}),
  };
}

// Keep nested JSON diagnostics and expose their numeric leaves in CSV and aggregates.
export function flattenNumbers(object, prefix = '', out = {}) {
  for (const [key, value] of Object.entries(object)) {
    const name = prefix ? prefix + '_' + key : key;
    if (typeof value === 'number') out[name] = value;
    else if (value && typeof value === 'object' && !Array.isArray(value)) flattenNumbers(value, name, out);
  }
  return out;
}

export { runMatch };
