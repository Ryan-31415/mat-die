import { createMatch, initialMatchProgress, MATCH_RESULT_TICKS, ROUND_RESULT_TICKS } from '@/engine/match';
import { createRound } from '@/engine/round';
import { EMPTY_INPUT } from '@/engine/input';
import { CHARACTERS, type CharacterType } from '@/types/game';
import { createDifficultyRuntime, createDifficultySession, resolveTraits, stepDifficulty } from '@/ai/difficulty/difficulty';
import type { EngineController } from '@/types/engineRuntime';
import type { SpectateConfig } from './config';
import { keyMask, packMasks } from './codec';
import { readStats, sumStats, type SideStats } from './stats';
import type { Winner } from '@/engine/match';
import { recordStagnationEvent, type StagnationEvents } from './stagnation';

export const ENGINE_VERSION: string = import.meta.env.VITE_ENGINE_VERSION || 'unknown';
export const MAX_RECORD_TICKS = 1_000_000;
const MAX_CLONE_RECORDS = 500_000;
export const START_TIME = 10_000;
export const aiSeeds = (seed: number): [number, number] => [(seed ^ 0x9e3779b1) >>> 0, (seed ^ 0x85ebca6b) >>> 0];
const roundConfig = (c: SpectateConfig) => ({
  players: [CHARACTERS[c.characters[0]], CHARACTERS[c.characters[1]]] as [typeof CHARACTERS[CharacterType], typeof CHARACTERS[CharacterType]],
  gameMode: 'multi' as const, mapId: c.map, roundTimeLimit: c.seconds, seed: c.seed, startTime: START_TIME, collectDiagnostics: true,
});
export const preview = (c: SpectateConfig) => createRound(roundConfig(c)).state;
interface RawRound {
  startTime: number; overtime: boolean; number: number;
  inputs: [number[], number[]]; clones: Record<string, Record<string, number>>;
  winner: Winner | null; finalHealth: [number, number]; statistics: SideStats;
  termination: 'ko' | 'timeout' | 'partial';
  stagnationEvents?: StagnationEvents;
  stagnationTruncated?: boolean;
}
export interface SpectateReplayRound extends Omit<RawRound, 'inputs' | 'clones'> {
  ticks: number; p1Inputs: string; p2Inputs: string; cloneInputs: Record<string, Record<string, number>>;
}
export interface SpectateReplay {
  schemaVersion: 2; engineVersion: string; config: SpectateConfig;
  environmentSeed: number; aiSeeds: [number, number]; traits: ReturnType<typeof resolveTraits>[];
  complete: boolean; scores: [number, number]; winner: Winner | null;
  rounds: SpectateReplayRound[]; statistics: SideStats;
}
export function createSpectateSession(input: SpectateConfig) {
  const config = structuredClone(input);
  const seeds = aiSeeds(config.seed);
  let current: RawRound;
  let cloneRecords = 0;
  let cloneTick: Record<string, number> = {};
  const completed: RawRound[] = [];
  const controller = (i: 0 | 1): EngineController => ({
    initial: () => createDifficultyRuntime(createDifficultySession(seeds[i])),
    reset: previous => createDifficultyRuntime(previous.session),
    step(world, previous) {
      const state = stepDifficulty(world, config.ai[i], previous, i === 0 ? 1 : 2);
      current.inputs[i].push(keyMask(state.keys));
      if (state.memory?.stagnation) {
        current.stagnationEvents ??= [[], []];
        if (!recordStagnationEvent(current.stagnationEvents[i], current.inputs[i].length, state.memory.stagnation, state.memory.tacticalFailure)) current.stagnationTruncated = true;
      }
      return { keys: state.keys, state };
    },
  });
  const match = createMatch({ ...roundConfig(config), maxRounds: config.maxRounds, runtime: {
    controllers: { 1: controller(0), 2: controller(1) },
    recordCloneInput: (id, keys) => { cloneTick[id] = keyMask(keys); cloneRecords++; },
  } });
  const traits = config.ai.map((ai, i) => resolveTraits(ai, createDifficultySession(seeds[i])));
  const fresh = (): RawRound => ({ startTime: match.round.state.now, overtime: match.round.state.isOvertime,
    number: match.round.state.combatVisual.roundId, inputs: [[], []], clones: {}, winner: null,
    finalHealth: [match.round.state.players[0].health, match.round.state.players[1].health],
    statistics: readStats(match.round.state), termination: 'partial' });
  current = fresh();
  let delay = 0;
  let finished = false;
  let recordedTicks = 0;
  let limitReached = false;
  const capture = () => {
    const state = match.round.state;
    current.winner = state.roundWinner;
    current.finalHealth = [state.players[0].health, state.players[1].health];
    current.statistics = readStats(state);
    current.termination = !state.roundWinner ? 'partial' : state.players.some(p => p.health <= 0) ? 'ko' : 'timeout';
  };
  return {
    config, traits,
    get state() { return match.round.state; },
    get progress() { return match.progress; },
    get finished() { return finished; },
    get limitReached() { return limitReached; },
    get tick() { return match.round.tick; },
    get stagnationTimeline() {
      return { ticks: current.inputs[0].length, stagnationEvents: current.stagnationEvents,
        stagnationTruncated: current.stagnationTruncated };
    },
    step() {
      if (finished) return;
      if (delay > 0) {
        if (--delay === 0) {
          if (match.progress.matchWinner !== null) finished = true;
          else { match.advanceRound(); current = fresh(); }
        }
        return;
      }
      if (recordedTicks >= MAX_RECORD_TICKS || cloneRecords >= MAX_CLONE_RECORDS) { limitReached = true; finished = true; capture(); return; }
      cloneTick = {};
      const events = match.step(EMPTY_INPUT);
      recordedTicks++;
      if (Object.keys(cloneTick).length) current.clones[String(match.round.tick - 1)] = cloneTick;
      if (events.length) {
        capture();
        completed.push(current);
        delay = match.progress.matchWinner === null ? ROUND_RESULT_TICKS : MATCH_RESULT_TICKS;
      }
    },
    statistics(total: boolean) {
      const live = readStats(match.round.state);
      return total ? sumStats(...completed.map(r => r.statistics), ...(completed.includes(current) ? [] : [live])) : live;
    },
    replay(): SpectateReplay {
      if (!completed.includes(current)) capture();
      const rounds = completed.includes(current) ? completed : [...completed, current];
      return { schemaVersion: 2, engineVersion: ENGINE_VERSION, config: structuredClone(config), environmentSeed: config.seed,
        aiSeeds: seeds, traits, complete: match.progress.matchWinner !== null, scores: [...match.progress.scores],
        winner: match.progress.matchWinner, statistics: sumStats(...rounds.map(r => r.statistics)),
        rounds: rounds.map(r => ({ startTime: r.startTime, overtime: r.overtime, number: r.number,
          ticks: r.inputs[0].length, p1Inputs: packMasks(r.inputs[0]), p2Inputs: packMasks(r.inputs[1]),
          cloneInputs: structuredClone(r.clones),
          winner: r.winner, finalHealth: r.finalHealth, statistics: r.statistics, termination: r.termination,
          ...(r.stagnationEvents ? { stagnationEvents: structuredClone(r.stagnationEvents), stagnationTruncated: !!r.stagnationTruncated } : {}) })),
      };
    },
  };
}
export { initialMatchProgress };
