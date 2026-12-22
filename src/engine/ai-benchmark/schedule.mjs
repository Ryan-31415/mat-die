// Experiment schedules: presets, configuration parsing and deterministic job
// generation. Pure functions so tests can inspect plans without workers.
import assert from 'node:assert/strict';
import { availableParallelism } from 'node:os';

export const VERSUS_VERSION = 'baseline';

// Separate streams for environment and each agent role. Standard/balance
// preserve role seeds across seat swaps; versus also crosses seed assignment.
// Scheduling never affects these values.
export function seedFor(base, index, stream) {
  let value = (base ^ Math.imul(index + 1, 0x9e3779b1) ^ Math.imul(stream + 1, 0x85ebca6b)) >>> 0;
  value = Math.imul(value ^ (value >>> 16), 0x7feb352d);
  value = Math.imul(value ^ (value >>> 15), 0x846ca68b);
  return (value ^ (value >>> 16)) >>> 0;
}

function* agentPairs(config) {
  const agents = config.difficulties.flatMap(difficulty => config.characters.map(character => ({ difficulty, character })));
  if (config.matchups === 'versus') {
    // Direct cross-version duel: every agent meets its own version-B counterpart.
    for (const agent of agents) {
      const opponent = { ...agent, version: VERSUS_VERSION };
      yield [agent, opponent];
    }
    return;
  }
  // Unordered agent pairs, retaining the standard matrix order.
  for (let a = 0; a < agents.length; a++) {
    for (let b = a; b < agents.length; b++) {
      const A = agents[a];
      const B = agents[b];
      if (config.matchups === 'balance' && (A.difficulty !== B.difficulty || A.character === B.character)) continue;
      yield [A, B];
    }
  }
}

export function countMatches(config) {
  let pairs = 0;
  for (const _pair of agentPairs(config)) pairs++;
  return pairs * config.maps.length * config.seeds * (config.matchups === 'versus' ? 4 : 2);
}

export function makeJobs(config) {
  const jobs = [];
  for (const [agentA, agentB] of agentPairs(config)) {
    for (const map of config.maps) {
      for (let index = 0; index < config.seeds; index++) {
        const versus = config.matchups === 'versus';
        const seedA = seedFor(config.seed, index, 1);
        const seedB = seedFor(config.seed, index, 2);
        const environmentSeed = seedFor(config.seed, index, 0);
        const seedBlock = jobs.length / 4;
        // Each versus block crosses version x seat x AI seed assignment.
        // Keep pair IDs unique for the existing two-seat statistics.
        for (const seedSwap of versus ? [false, true] : [false]) {
          const A = { ...agentA, seed: seedSwap ? seedB : seedA };
          const B = { ...agentB, seed: seedSwap ? seedA : seedB };
          const pair = jobs.length / 2;
          for (const swap of [false, true]) {
            jobs.push({
              id: jobs.length, pair, seedIndex: index, swap, map, environmentSeed,
              ...(versus && { seedBlock, seedSwap }),
              p1: swap ? B : A, p2: swap ? A : B,
              seconds: config.seconds, maxTicks: config.maxTicks, diagnostics: config.diagnostics,
              profileAI: config.profileAI, profileAIInternal: config.profileAIInternal, rawDecision: config.rawDecision,
              replay: config.replay,
            });
          }
        }
      }
    }
  }
  return jobs;
}

export function parseConfig(engine, args) {
  const all = { difficulties: [...engine.AI_PRESET_IDS], characters: Object.keys(engine.CHARACTERS), maps: Object.keys(engine.MAPS) };
  const presets = {
    smoke: { difficulties: ['easy', 'perfect'], characters: ['gladiator', 'archer'], maps: ['default'], seeds: 1, seconds: 3 },
    // Full roster on the basic arena with a single seed per pairing.
    quick: { ...all, maps: ['default'], seeds: 1, seconds: 60 },
    extended: { ...all, seeds: 3, seconds: 60 },
    standard: { ...all, seeds: 1, seconds: 60 },
    full: { ...all, seeds: 10, seconds: 60 },
    'balance-quick': { ...all, seeds: 1, seconds: 60, matchups: 'balance' },
    balance: { ...all, seeds: 2, seconds: 60, matchups: 'balance' },
    'balance-deep': { ...all, seeds: 5, seconds: 60, matchups: 'balance' },
    // Direct cross-version duels between the current AI and --ai-version.
    versus: { ...all, seeds: 3, seconds: 60, matchups: 'versus' },
    'versus-deep': { ...all, seeds: 10, seconds: 60, matchups: 'versus' },
  };
  const preset = args.preset ?? 'quick';
  assert(Object.hasOwn(presets, preset), 'Unknown preset: ' + preset);
  const defaults = presets[preset];
  function selected(value, fallback, allowed, name) {
    const list = value === undefined ? fallback : value.split(',').map(x => x.trim());
    assert(list.length && list.every(x => allowed.includes(x)) && new Set(list).size === list.length,
      'Invalid or duplicate ' + name + ': ' + list.join(','));
    return list;
  }
  function integer(value, fallback, min, max, name) {
    const n = value === undefined ? fallback : Number(value);
    assert(Number.isSafeInteger(n) && n >= min && n <= max, name + ' must be an integer from ' + min + ' to ' + max);
    return n;
  }
  const versus = defaults.matchups === 'versus';
  if (versus && !args['ai-version'] && !args['dry-run']) {
    throw new Error('Versus presets compare the current AI against --ai-version DIR|FILE');
  }
  const seconds = args.seconds === 'unlimited' ? 0 : integer(args.seconds, defaults.seconds, 0, 600, 'seconds');
  const maxTicks = args['max-ticks'] === undefined ? null : integer(args['max-ticks'], null, 1, Number.MAX_SAFE_INTEGER, 'max-ticks');
  assert(maxTicks === null || seconds === 0, '--max-ticks requires an unlimited match');
  const rawDecision = !!args['raw-decision'];
  assert(!rawDecision || (!args['profile-ai-internal'] && (seconds > 0 || maxTicks !== null)),
    '--raw-decision requires a bounded match and cannot be combined with internal profiling');
  const characters = selected(args.characters, defaults.characters, all.characters, 'characters');
  assert(defaults.matchups !== 'balance' || characters.length >= 2, 'Balance presets require at least two different characters');
  return {
    preset,
    ...(defaults.matchups && { matchups: defaults.matchups }),
    ...(versus && { aiVersion: args['ai-version'] ?? null, versusSeedDesign: 'crossed-v1' }),
    difficulties: selected(args.difficulties, defaults.difficulties, all.difficulties, 'difficulties'),
    characters,
    maps: selected(args.maps, defaults.maps, all.maps, 'maps'),
    seeds: integer(args.seeds, defaults.seeds, 1, 10000, 'seeds'),
    seed: integer(args.seed, 731, 0, 0xffffffff, 'seed'),
    seconds, maxTicks,
    workers: integer(args.workers, Math.max(1, Math.min(8, availableParallelism() - 1)), 1, 256, 'workers'),
    diagnostics: !args['no-diagnostics'],
    profileAI: !!(args['profile-ai'] || args['profile-ai-internal'] || rawDecision),
    profileAIInternal: !!args['profile-ai-internal'],
    rawDecision,
    replay: !!args.replay,
    warmup: integer(args.warmup, 0, 0, 100, 'warmup'),
  };
}
