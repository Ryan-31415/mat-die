import { CHARACTERS, type Character, type CharacterType } from '@/types/game';
import { MAPS, type MapId } from '@/types/map';
import { AI_PRESET_LABELS, AI_TRAIT_LABELS, type AIPreset, type AITraits } from '@/types/ai';
import { createRound } from '@/engine/round';
import { initialMatchProgress, scoreRound, type Winner } from '@/engine/match';
import { EMPTY_INPUT } from '@/engine/input';
import { maskKeys, unpackMasks } from './codec';
import { parseConfig, validSeed, type SpectateConfig } from './config';
import { ENGINE_VERSION, MAX_RECORD_TICKS } from './session';
import type { SideStats } from './stats';
import { parseStagnationEvents, type StagnationEvents } from './stagnation';

const owns = (object: object, key: unknown): key is string => typeof key === 'string' && Object.prototype.hasOwnProperty.call(object, key);
const finite = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n);
const winner = (v: unknown): v is Winner | null => v === null || v === 1 || v === 2 || v === 'draw';
const health = (v: unknown): v is [number, number] => Array.isArray(v) && v.length === 2 && v.every(finite);
const validStats = (v: unknown): v is SideStats => Array.isArray(v) && v.length === 2 && v.every(s => s && typeof s === 'object' && !Array.isArray(s) && Object.values(s).every(finite));
const invalid = () => new Error('잘못된 리플레이 데이터입니다.');
export const MAX_REPLAY_TICKS = MAX_RECORD_TICKS;
export interface PlaybackRound {
  number: number; overtime: boolean; startTime: number; ticks: number;
  p1: Uint16Array; p2: Uint16Array; clones?: Record<string, Record<string, number>>;
  winner: Winner | null; finalHealth: [number, number]; statistics?: SideStats;
  stagnationEvents?: StagnationEvents; stagnationTruncated?: boolean;
}
export interface PlaybackFile {
  version: 1 | 2; characters: [CharacterType, CharacterType]; difficulties: [string, string];
  map: MapId; seed: number; seconds: number; maxRounds: number;
  complete: boolean; winner: Winner | null; rounds: PlaybackRound[]; statistics?: SideStats; warning: string;
  traits?: [AITraits, AITraits];
  config?: SpectateConfig;
}
function decodeRound(value: unknown, legacy = false): PlaybackRound {
  if (!value || typeof value !== 'object') throw invalid();
  const r = value as Record<string, unknown>;
  if (!finite(r.ticks) || !Number.isSafeInteger(r.ticks) || r.ticks < 0 || r.ticks > MAX_REPLAY_TICKS ||
    !finite(r.startTime) || r.startTime < 0 || !winner(r.winner) || !health(r.finalHealth) ||
    typeof r.p1Inputs !== 'string' || typeof r.p2Inputs !== 'string') throw invalid();
  if (!legacy && (!finite(r.number) || !Number.isInteger(r.number) || r.number < 1 || r.number > 6 ||
    typeof r.overtime !== 'boolean' || !validStats(r.statistics) ||
    !r.cloneInputs || typeof r.cloneInputs !== 'object' || Array.isArray(r.cloneInputs))) throw invalid();
  if (r.cloneInputs !== undefined && (!r.cloneInputs || typeof r.cloneInputs !== 'object' || Array.isArray(r.cloneInputs))) throw invalid();
  const clones = r.cloneInputs as Record<string, Record<string, number>> | undefined;
  if (clones) for (const [tick, entries] of Object.entries(clones)) {
    if (!/^(0|[1-9]\d*)$/.test(tick) || Number(tick) >= r.ticks || !entries || typeof entries !== 'object' || Array.isArray(entries)) throw invalid();
    for (const mask of Object.values(entries)) if (!Number.isInteger(mask) || mask < 0 || mask > 0x3fff) throw invalid();
  }
  const stagnationEvents = r.stagnationEvents === undefined ? undefined : parseStagnationEvents(r.stagnationEvents, r.ticks);
  if (r.stagnationEvents !== undefined && !stagnationEvents || r.stagnationTruncated !== undefined && typeof r.stagnationTruncated !== 'boolean') throw invalid();
  return { number: legacy ? 1 : r.number as number, overtime: !legacy && r.overtime === true, startTime: r.startTime,
    ticks: r.ticks, p1: unpackMasks(r.p1Inputs, r.ticks), p2: unpackMasks(r.p2Inputs, r.ticks),
    clones, winner: r.winner, finalHealth: r.finalHealth, statistics: legacy ? undefined : r.statistics as SideStats,
    ...(stagnationEvents ? { stagnationEvents, stagnationTruncated: r.stagnationTruncated === true } : {}) };
}
export function parseReplay(value: unknown): PlaybackFile {
  if (!value || typeof value !== 'object') throw new Error('지원하지 않는 리플레이 형식입니다.');
  const r = value as Record<string, unknown>;
  if (r.schemaVersion === 1) {
    const p1 = r.p1 as Record<string, unknown>, p2 = r.p2 as Record<string, unknown>;
    if (!p1 || !p2 || !owns(CHARACTERS, p1.character) || !owns(CHARACTERS, p2.character)) throw new Error('리플레이의 캐릭터를 찾을 수 없습니다.');
    if (!owns(MAPS, r.map) || !validSeed(r.environmentSeed) || !finite(r.seconds) || r.seconds < 0 || r.seconds > 600) throw invalid();
    const round = decodeRound(r, true);
    return { version: 1, characters: [p1.character as CharacterType, p2.character as CharacterType],
      difficulties: [String(p1.difficulty ?? ''), String(p2.difficulty ?? '')], map: r.map as MapId, seed: r.environmentSeed,
      seconds: r.seconds, maxRounds: 1, complete: round.winner !== null, winner: round.winner, rounds: [round],
      warning: '기존 벤치마크 리플레이입니다. 엔진 버전에 따라 재현 결과가 달라질 수 있습니다.' };
  }
  if (r.schemaVersion !== 2) throw new Error('지원하지 않는 리플레이 형식입니다.');
  const config = parseConfig(r.config);
  if (!config || r.environmentSeed !== config.seed || !Array.isArray(r.rounds) || r.rounds.length < 1 ||
    r.rounds.length > config.maxRounds + 1 || typeof r.complete !== 'boolean' || !winner(r.winner) ||
    !validStats(r.statistics) || typeof r.engineVersion !== 'string') throw invalid();
  const rounds = r.rounds.map(v => decodeRound(v));
  if (rounds.reduce((sum, round) => sum + round.ticks, 0) > MAX_REPLAY_TICKS ||
    rounds.some((round, i) => round.number !== i + 1 || (i < rounds.length - 1 && round.winner === null)) ||
    (r.complete && (r.winner === null || rounds[rounds.length - 1].winner === null))) throw invalid();
  // Reconstruct match progress using exactly the same rules as live matches.
  let progress = initialMatchProgress();
  for (const round of rounds) {
    if (progress.matchWinner !== null || round.overtime !== progress.isOvertime) throw invalid();
    if (round.winner !== null) progress = scoreRound(progress, round.winner, config.maxRounds);
  }
  if (!health(r.scores) || r.scores.some((score, i) => score !== progress.scores[i]) ||
    r.winner !== progress.matchWinner || r.complete !== (progress.matchWinner !== null)) throw invalid();
  const traitKeys = Object.keys(AI_TRAIT_LABELS);
  const traits = Array.isArray(r.traits) && r.traits.length === 2 && r.traits.every(side =>
    side && typeof side === 'object' && traitKeys.every(key => finite(side[key]) && side[key] >= 0 && side[key] <= 2))
    ? r.traits as [AITraits, AITraits] : undefined;
  return { version: 2, characters: config.characters, difficulties: [config.ai[0].difficulty, config.ai[1].difficulty],
    map: config.map, seed: config.seed, seconds: config.seconds, maxRounds: config.maxRounds, complete: r.complete,
    winner: r.winner, rounds, traits, config, statistics: r.statistics, warning: ENGINE_VERSION === 'unknown' || r.engineVersion !== ENGINE_VERSION
      ? '엔진 버전이 다르거나 확인할 수 없습니다. 정확한 재현이 보장되지 않습니다.' : '' };
}
export function difficultyLabel(id: string) {
  return owns(AI_PRESET_LABELS, id) ? AI_PRESET_LABELS[id as AIPreset | 'custom'] : id;
}
// Keep at most two minutes of recent ten-second restore points per active round.
export type PlaybackPoints = Map<number, ReturnType<ReturnType<typeof createRound>['checkpoint']>>;
export function createPlaybackRound(file: PlaybackFile, index: number, points?: PlaybackPoints, target = 0) {
  const record = file.rounds[index];
  let tick = 0;
  const game = createRound({
    players: file.characters.map(id => CHARACTERS[id]) as [Character, Character],
    gameMode: 'multi', mapId: file.map, roundTimeLimit: file.seconds, seed: file.seed,
    startTime: record.startTime, overtime: record.overtime, roundNumber: record.number, collectDiagnostics: true,
    ...(record.clones && { runtime: { replayCloneInput: (id: string) => {
      const entries = record.clones?.[String(tick)];
      if (!entries || !Object.prototype.hasOwnProperty.call(entries, id)) throw new Error('분신 입력 기록이 일치하지 않습니다.');
      return maskKeys(entries[id]);
    } } }),
  });
  if (points) {
    const nearest = Math.max(0, ...Array.from(points.keys()).filter(position => position <= target));
    if (nearest) {
      game.restore(points.get(nearest)!);
      tick = nearest;
    }
  }
  return {
    get state() { return game.state; },
    get tick() { return tick; },
    get ended() { return tick >= record.ticks || !game.state.isRoundActive; },
    step() {
      if (tick >= record.ticks || !game.state.isRoundActive) return;
      const keys = { ...EMPTY_INPUT, ...maskKeys(record.p1[tick] | record.p2[tick]) };
      game.step(keys);
      tick++;
      if (points && tick % 600 === 0 && !points.has(tick)) {
        if (points.size >= 12) points.delete(points.keys().next().value!);
        points.set(tick, game.checkpoint());
      }
    },
    verify() {
      return tick === record.ticks && game.state.roundWinner === record.winner &&
        game.state.players.every((player, i) => Math.abs(player.health - record.finalHealth[i]) < 1e-7);
    },
  };
}
