import type { StagnationKind, StagnationMemory } from '@/ai/stagnation/types';
export const STAGNATION_LABELS: Record<StagnationKind, string> = {
  normal: '정상', suspected: '교착 의심', static: '정적 교착', dynamic: '동적 교착', strategic: '전략적 대기',
};
export const MAX_STAGNATION_EVENTS = 5000;
export interface StagnationEvent { tick: number; kind: StagnationKind }
export type StagnationEvents = [StagnationEvent[], StagnationEvent[]];

/** Events refer to the completed tick count, not wall-clock time. */
export function recordStagnationEvent(events: StagnationEvent[], tick: number, memory?: StagnationMemory) {
  if (!memory || (events[events.length - 1]?.kind ?? 'normal') === memory.kind) return true;
  if (events.length >= MAX_STAGNATION_EVENTS) return false;
  events.push({ tick, kind: memory.kind });
  return true;
}
export function parseStagnationEvents(value: unknown, ticks: number): StagnationEvents | undefined {
  if (!Array.isArray(value) || value.length !== 2) return;
  for (const side of value) {
    if (!Array.isArray(side) || side.length > MAX_STAGNATION_EVENTS) return;
    let last = 0;
    for (const event of side) {
      if (!event || !Number.isSafeInteger(event.tick) || event.tick <= last || event.tick > ticks ||
          typeof event.kind !== 'string' || !Object.prototype.hasOwnProperty.call(STAGNATION_LABELS, event.kind)) return;
      last = event.tick;
    }
  }
  return value as StagnationEvents;
}
export function stagnationAt(events: readonly StagnationEvent[], tick: number): StagnationKind {
  let lo = 0, hi = events.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (events[mid].tick <= tick) lo = mid + 1; else hi = mid;
  }
  return events[lo - 1]?.kind ?? 'normal';
}
