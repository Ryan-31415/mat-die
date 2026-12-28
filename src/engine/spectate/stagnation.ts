import type { StagnationKind, StagnationMemory } from '@/ai/stagnation/types';
export const STAGNATION_LABELS: Record<StagnationKind, string> = {
  normal: '정상', suspected: '교착 의심', static: '정적 교착', dynamic: '동적 교착', strategic: '전략적 대기',
};
import type { FailureKind, FailureMemory, FailurePlan } from '@/ai/stagnation/failure';

export const FAILURE_LABELS: Record<FailureKind, string> = {
  static: '정적 교착', oscillation: '반복 이동', approach: '접근 실패', retreat: '후퇴 실패',
  pressure: '누적 피해 방어 검토', attack: '공격 실패', 'missed-opportunity': '공격 기회 상실', 'repeated-hit': '반복 피격', 'losing-exchange': '불리한 피해 교환',
};
export const FAILURE_PHASES = {
  detected: '감지', selected: '대안 선택', applied: '입력 적용', improved: '진전 확인',
  expired: '진전 없이 종료', interrupted: '중단', unapplied: '입력 미적용',
} as const;
export const FAILURE_MODES: Record<FailurePlan['mode'], string> = {
  move: '이동 목표 변경', recheck: '점프 예상 시점 경과 후 공격 재검토',
};
export const MAX_STAGNATION_EVENTS = 5000;
export interface StagnationEvent {
  tick: number; kind: StagnationKind;
  failure?: { kind: FailureKind; phase: keyof typeof FAILURE_PHASES; mode?: FailurePlan['mode'] };
}
export type StagnationEvents = [StagnationEvent[], StagnationEvent[]];

/** Events refer to the completed tick count, not wall-clock time. */
export function recordStagnationEvent(events: StagnationEvent[], tick: number, memory?: StagnationMemory, state?: FailureMemory) {
  if (!memory) return true;
  const last = events.at(-1);
  const completed = state?.outcome ? last?.failure : undefined;
  const kind = state?.trial?.kind ?? completed?.kind ?? state?.kind;
  const mode = state?.trial?.mode ?? completed?.mode;
  const phase = state?.trial ? state.trial.appliedAt === undefined ? 'selected' : 'applied'
    : state?.outcome ?? 'detected';
  if ((last?.kind ?? 'normal') === memory.kind && last?.failure?.kind === kind &&
      (!kind || last?.failure?.phase === phase && last.failure.mode === mode)) return true;
  if (events.length >= MAX_STAGNATION_EVENTS) return false;
  events.push({ tick, kind: memory.kind, ...(kind ? { failure: { kind, phase, ...(mode && { mode }) } } : {}) });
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
      if (event.failure !== undefined && (!event.failure || typeof event.failure.kind !== 'string' ||
          typeof event.failure.phase !== 'string' || !Object.prototype.hasOwnProperty.call(FAILURE_LABELS, event.failure.kind) ||
          !Object.prototype.hasOwnProperty.call(FAILURE_PHASES, event.failure.phase) ||
          event.failure.mode !== undefined && (typeof event.failure.mode !== 'string' ||
            !Object.prototype.hasOwnProperty.call(FAILURE_MODES, event.failure.mode)))) return;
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
