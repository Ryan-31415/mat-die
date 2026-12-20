// Same contract for automated matches and exported development recordings.
import type { ActionEvent, Sample, Side } from './advice';
import { WINDOW_TICKS } from './advice';
import type { CharacterType, GameMode } from '@/types/game';
import type { AISettings } from '@/types/ai';
import type { MapId } from '@/types/map';
import type { Winner } from '@/engine/match';

export const RECORD_VERSION = 2;
export const RULES = '72f3769-60hz';
export interface ActionRecord { side: Side; tick: number; kind: ActionEvent }
export interface ObservationRecord extends Sample { side: Side; tick: number; observedTick: number }
export interface Recording {
  schema: number;
  rules: string;
  group: string;
  match: string;
  round: number;
  part: number;
  mode: GameMode | 'auto';
  characters: [CharacterType, CharacterType];
  map: MapId;
  difficulty?: AISettings['difficulty'];
  models: string[];
  observations: ObservationRecord[];
  actions: ActionRecord[];
  ticks: number;
  end: 'chunk' | 'interrupted' | 'round' | 'match';
  winner: Winner | null;
}
export const actionClass = (kind: ActionEvent) =>
  kind === 'attack' ? 0 : kind === 'skill' || kind === 'charge' || kind === 'shield' ? 1 : kind === 'ultimate' ? 2 : -1;

// Decisions at tick t see the state before the attacks of t. Even those
// same-tick attacks do not count as advance predictions. Stop at the round end.
const endsCharge = (kind: ActionEvent) => kind === 'release' || kind === 'cancel' || kind === 'overcharge';

export function labelSamples(samples: ObservationRecord[], actions: ActionRecord[], ticks: number) {
  const result: { sample: ObservationRecord; labels: number[]; leads: number[];
    extended: number[]; fine: number[]; remaining: number[] }[] = [];
  const chargeStart: (number | undefined)[] = [undefined, undefined];
  const fineEnds = [4, 9, 16, 24];
  let first = 0;
  for (const sample of samples) {
    if (!sample.timing || ticks - sample.tick < WINDOW_TICKS[0]) continue;
    while (first < actions.length && actions[first].tick <= sample.tick) {
      const a = actions[first++];
      if (a.kind === 'charge') chargeStart[a.side - 1] = a.tick;
      if (endsCharge(a.kind)) chargeStart[a.side - 1] = undefined;
    }
    const leads = Array<number>(8).fill(0);
    const extended = Array<number>(8).fill(0);
    const fine = Array<number>(16).fill(0);
    const start = chargeStart[2 - sample.side];
    let sameCharge = start !== undefined && start <= sample.observedTick;
    const observedCharge = sample.features[14] > 0;
    if (!observedCharge) extended[6] = extended[7] = -1;
    for (let index = first; index < actions.length; index++) {
      const action = actions[index], dt = action.tick - sample.tick;
      if (dt > WINDOW_TICKS[1]) break;
      if (sample.side === action.side) continue;
      const kind = action.kind === 'release' && sameCharge && observedCharge ? 3 : actionClass(action.kind);
      if (endsCharge(action.kind)) sameCharge = false;
      if (kind < 0) continue;
      const head = kind * 2 + Number(dt > WINDOW_TICKS[0]);
      extended[head] = 1;
      leads[head] ||= dt;
      fine[4 * kind + fineEnds.findIndex(end => dt <= end)] = 1;
    }
    for (let kind = 0; kind < 4; kind++) {
      if (ticks - sample.tick < WINDOW_TICKS[1]) extended[2 * kind + 1] = -1;
      for (const [i, end] of fineEnds.entries()) {
        if (ticks - sample.tick < end || (kind === 3 && !observedCharge)) fine[4 * kind + i] = -1;
      }
    }
    const remaining = Array.from({ length: 4 }, (_, i) => {
      const lead = leads[2 * i] || leads[2 * i + 1];
      return lead ? lead / WINDOW_TICKS[1] : -1;
    });
    result.push({ sample, labels: extended.slice(0, 6), leads: leads.slice(0, 6), extended, fine, remaining });
  }
  return result;
}
