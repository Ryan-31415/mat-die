import { createMatch } from '@/engine/match';
import { EMPTY_INPUT } from '@/engine/input';
import { CHARACTERS, type CharacterType } from '@/types/game';
import { createAISettings, type AIPreset } from '@/types/ai';
import type { EngineController } from '@/types/engineRuntime';
import type { MapId } from '@/types/map';
import { createDifficultySession, createDifficultyRuntime, stepDifficulty } from '@/hooks/ai/difficulty';
import { seededRandom } from '@/hooks/ai/random';
import { type Assistance, type Side, type ActionEvent, TICK_MS } from '@/hooks/ai/ml/advice';
import { type Recording, RECORD_VERSION, RULES } from '@/hooks/ai/ml/records';
import type { Models } from '@/hooks/ai/ml/network';
import { loadEvaluationBaseline } from '@/test/aiBaseline';
import { keysForSide } from '@/test/aiEvaluation';
import { counters, screenRound } from './screen';

export interface Job {
  group: string;
  side: Side;
  character: CharacterType;
  opponent: CharacterType;
  map: MapId;
  seed: number;
  seconds: number;
  rounds: number;
  preset: AIPreset;
  script?: boolean;
  mode: 'collect' | 'policy' | 'evaluate' | 'profile' | 'shadow';
  models: Models;
  exploration: number;
  maxTicks?: number;
  force?: number[];
  frozen?: boolean;
  heuristic?: boolean;
  measureRewards?: boolean;
  measureResponse?: boolean;
}

type Baseline = ReturnType<typeof loadEvaluationBaseline>;
export { loadEvaluationBaseline };
export { loadNetwork, infer, FEATURES, FEATURE_VERSION, characterOrder } from '@/hooks/ai/ml/network';
export { labelSamples, actionClass, RULES, RECORD_VERSION } from '@/hooks/ai/ml/records';
export { domains } from './screen';
export { seededRandom };
export { CHARACTERS, createAISettings };
export { MAPS } from '@/types/map';

// Alternates rushing, withdrawing, delaying and holding. No access to pending inputs.
function feint(side: Side, seed: number) {
  return (world: Parameters<EngineController['step']>[0]) => {
    const me = world.players[side - 1], other = world.players[2 - side];
    const t = world.now - 10000 + seed % 1100;
    const toward = me.x < other.x ? 1 : -1;
    const dir = t % 2400 < 1560 ? toward : -toward;
    return keysForSide({ ...EMPTY_INPUT, arrowRight: dir > 0, arrowLeft: dir < 0,
      arrowUp: t % 1700 < 50, shift: t % (t < 6500 ? 860 : 520) < 125,
      enter: t % 3600 > 2150, backslash: t % 4800 > 3280 }, side);
  };
}

export function play(job: Job, baseline: Baseline) {
  const { side, seed, mode, models } = job;
  const other = side === 1 ? 2 : 1;
  const characters: Recording['characters'] = side === 1 ? [job.character, job.opponent] : [job.opponent, job.character];
  const profile = mode === 'profile';
  const inspect = mode === 'evaluate' || mode === 'shadow';
  const settings = createAISettings(job.preset);
  const rng = seededRandom((job.exploration ^ seed) >>> 0);
  const costs: number[] = [], decisions: number[] = [], simultaneous: number[] = [];
  const trajectory: number[][] = [];
  const auxiliary: Record<string, { damage: number; position: number; mana: number }> = {};
  const responseTrace: { round: number; keys: string; decision?: string; damage: number; mana: number }[] = [];
  let candidateKeys = '';
  const metrics = counters(), recordings: Recording[] = [];
  const outcomes = { received: 0, dealt: 0, defenseMana: 0, unblockedMana: 0, blocked: 0,
    attacks: 0, hits: 0, skillMana: 0, ultimateMana: 0, lava: 0, cloneTicks: 0 };
  const events: ActionEvent[] = [];
  const calls = { timing: 0, strategy: 0, both: 0, allStepsMs: 0, decisions: 0 };
  let tick = 0, total = 0, round = 0, choiceIndex = 0;
  let record: Recording;

  const assistance: Assistance | undefined = profile && !(models.timing || models.strategy) ? undefined : {
    ...models, shadow: mode === 'shadow',
    sampleStrategy: mode === 'policy' ? probabilities => {
      let sample = rng.next();
      let choice = 0;
      while (choice < probabilities.length - 1 && (sample -= probabilities[choice]) > 0) choice++;
      return job.force?.[choiceIndex++] ?? choice;
    } : job.heuristic ? (_, features) => {
      const protectLead = features[27] < 0.4 && features[22] > features[23] + 0.05;
      return protectLead ? 2 : features[0] < features[29] ? 1 : 0;
    } : undefined,
    record: profile ? undefined : sample => record.observations.push({ ...sample, side, tick,
      observedTick: tick - Math.round(sample.observationAge / TICK_MS) }),
    cost: profile ? (elapsed, timing, strategy) => {
      if (timing || strategy) costs.push(elapsed);
      if (timing && strategy) simultaneous.push(elapsed);
      calls.timing += +timing; calls.strategy += +strategy; calls.both += +(timing && strategy);
    } : undefined,
  };
  function controller(candidate: boolean): EngineController {
    const api = candidate && !job.frozen ? { createDifficultySession, createDifficultyRuntime, stepDifficulty } : baseline.api;
    const role = candidate ? side : other;
    return {
      initial: () => api.createDifficultyRuntime(api.createDifficultySession((seed ^ (candidate ? 0xa51 : 0x91d)) >>> 0)),
      reset: previous => api.createDifficultyRuntime(previous.session),
      step: (world, previous) => {
        const start = profile && candidate ? performance.now() : 0;
        const state = api.stepDifficulty(world, settings, previous, role, undefined, undefined, undefined,
          candidate ? assistance : undefined);
        if (candidate && profile) {
          const elapsed = performance.now() - start;
          calls.allStepsMs += elapsed;
          if (state.decisionsMade > previous.decisionsMade) { decisions.push(elapsed); calls.decisions++; }
        }
        if (job.measureResponse && candidate) candidateKeys = JSON.stringify(state.keys);
        return { state, keys: state.keys };
      },
    };
  }
  const match = createMatch({
    players: [CHARACTERS[characters[0]], CHARACTERS[characters[1]]], maxRounds: job.rounds,
    roundTimeLimit: job.seconds, mapId: job.map, seed, startTime: 10000,
    collectDiagnostics: !profile, runtime: {
      controllers: { [side]: controller(true), [other]: job.script ? feint(other, seed) : controller(false) },
      onAction: profile ? undefined : (owner, kind) => {
        if (owner === side) events.push(kind);
        record.actions.push({ side: owner, tick, kind });
      },
    },
  });
  const limit = job.maxTicks ?? (job.rounds * (job.seconds + 2) + 32) * 60;
  let error: string | undefined;
  while (match.progress.matchWinner === null && total < limit) {
    tick = 0; round++;
    const screen = inspect ? screenRound(side, metrics, round) : undefined;
    let shield: { mana: number; blocked: number } | undefined;
    const initial = match.round.state.players.map(p => p.health);
    let decision: (typeof record.observations)[number] | undefined;
    record = {
      schema: RECORD_VERSION, rules: RULES, group: job.group, match: job.group + '/' + side, round, part: 0,
      mode: 'auto', map: job.map, characters, difficulty: settings.difficulty, models: Object.values(models).filter(Boolean).map(m => m!.name),
      actions: [], observations: [], ticks: 0, end: 'interrupted', winner: null,
    };
    while (match.round.state.isRoundActive && total < limit) {
      events.length = 0;
      candidateKeys = '';
      const before = match.round.state;
      tick++; total++;
      match.step(EMPTY_INPUT);
      if (job.measureRewards) {
        const sample = record.observations.at(-1);
        if (sample?.tick === tick && sample.strategy) decision = sample.applied ? sample : undefined;
        if (decision) {
          const after = match.round.state;
          const slot = auxiliary[round + '/' + decision.tick] ??= { damage: 0, position: 0, mana: 0 };
          const score = (state: typeof before) => {
            const me = state.players[side - 1], enemy = state.players[other - 1];
            const diagnostics = state.diagnostics!;
            const damage = diagnostics.damageByOrigin.opponent;
            const cloneDamage = (owner: number) => Object.values(diagnostics.cloneActions[owner])
              .reduce((total, action) => total + action.damage, 0);
            const distance = Math.abs(me.x - enemy.x);
            const actions = diagnostics.actions[side - 1];
            return {
              damage: (damage[other - 1] - cloneDamage(side - 1)) / enemy.maxHealth -
                (damage[side - 1] - cloneDamage(other - 1)) / me.maxHealth,
              position: Math.abs(me.y - enemy.y) > 42 ? 0 :
                (Number(distance <= me.character!.attackRange) - Number(distance <= enemy.character!.attackRange)) / 2,
              mana: (actions.defense.blocked - actions.defense.mana - actions.skill.mana - actions.ultimate.mana) / 100,
            };
          };
          const start = score(before), end = score(after);
          slot.damage += end.damage - start.damage;
          slot.position += end.position - start.position;
          slot.mana += end.mana - start.mana;
        }
      }
      if (job.measureResponse) {
        const diagnostics = before.diagnostics!;
        const actions = diagnostics.actions[side - 1];
        responseTrace.push({ round, keys: candidateKeys,
          decision: decision && round + '/' + decision.tick,
          damage: (diagnostics.effectiveDamage[side - 1] - diagnostics.damageByOrigin.opponent[side - 1]) / 100,
          mana: actions.defense.mana + actions.skill.mana + actions.ultimate.mana });
      }
      if (job.force) {
        const player = match.round.state.players[side - 1];
        trajectory.push([player.x, player.y]);
      }
      screen?.(before, match.round.state, tick, events);
      if (inspect) {
        const state = match.round.state;
        if (state.clones.length) outcomes.cloneTicks++;
        if (events.includes('shield')) {
          const { mana, blocked } = before.diagnostics!.actions[side - 1].defense;
          shield = { mana, blocked };
        }
        if (shield && (!state.players[side - 1].isShielding || state.roundWinner)) {
          const { mana, blocked } = state.diagnostics!.actions[side - 1].defense;
          if (blocked === shield.blocked) outcomes.unblockedMana += mana - shield.mana;
          shield = undefined;
        }
      }
    }
    const state = match.round.state, d = state.diagnostics;
    if (inspect && d) {
      const a = d.actions[side - 1];
      outcomes.received += d.receivedDamage[side - 1];
      outcomes.dealt += d.effectiveDamage[side - 1];
      outcomes.defenseMana += a.defense.mana;
      outcomes.blocked += a.defense.blocked;
      outcomes.attacks += a.attack.uses;
      outcomes.hits += a.attack.hits;
      outcomes.skillMana += a.skill.mana;
      outcomes.ultimateMana += a.ultimate.mana;
      if (job.map === 'volcano') outcomes.lava += d.environmentDamage[side - 1];
    }
    if (state.players.some((p, i) => ![p.health, p.x, p.y].every(Number.isFinite) ||
      d && Math.abs(initial[i] + d.healing[i] - d.receivedDamage[i] - p.health) > 1e-7)) error = 'ledger';
    record.ticks = tick;
    record.winner = state.roundWinner;
    if (state.roundWinner) record.end = match.progress.matchWinner === null ? 'round' : 'match';
    if (!profile) recordings.push(record);
    if (error || !state.roundWinner) break;
    match.advanceRound();
  }
  if (match.progress.matchWinner === null) error ??= 'tick_limit';
  return { group: job.group, side, seed, character: job.character, opponent: job.opponent, map: job.map,
    script: !!job.script, winner: error ? null : match.progress.matchWinner, error, rounds: round, ticks: total,
    metrics, outcomes, recordings, calls, decisions, costs, simultaneous, trajectory, auxiliary, responseTrace };
}
