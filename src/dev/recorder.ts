import { createAISettings, type AISettings } from '@/types/ai';
import type { CharacterType, GameMode } from '@/types/game';
import type { MapId } from '@/types/map';
import { createPerceptionMemory, perceiveWorld } from '@/hooks/ai/perception';
import { createOpponentModel, observeOpponent } from '@/hooks/ai/learning';
import { advise, TICK_MS, type AssistanceState, type Sample, type Side } from '@/hooks/ai/ml/advice';
import { RECORD_VERSION, RULES, type Recording } from '@/hooks/ai/ml/records';
import type { GameEngineState } from '@/engine/round';
import type { EngineRuntimeOptions } from '@/types/engineRuntime';
import { saveChunk } from './storage';

let status = { enabled: false, pending: 0, error: '', saved: 0 };
const listeners = new Set<() => void>();
export const recordingStatus = () => status;
export function subscribeRecording(fn: () => void) {
  listeners.add(fn);
  return () => { listeners.delete(fn); };
}
function update(changes: Partial<typeof status>) {
  status = { ...status, ...changes };
  listeners.forEach(fn => fn());
}
export function toggleRecording(enabled: boolean) {
  update({ enabled, error: '' });
}

let group: string | undefined;
export function startRecordingGroup() { group = undefined; }

function recordingId() {
  // Local development over HTTP may have getRandomValues but no randomUUID.
  // Neither path should advance a match's random stream.
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), n => n.toString(16).padStart(2, '0')).join('');
}

interface CaptureOptions {
  mode: GameMode;
  characters: [CharacterType, CharacterType];
  map: MapId;
  settings?: AISettings;
  runtime?: EngineRuntimeOptions;
}
function newObserver() {
  return { perception: createPerceptionMemory(), model: createOpponentModel(), prior: undefined as AssistanceState | undefined };
}
export function createRecorder(options: CaptureOptions, write = saveChunk) {
  if (!status.enabled) return;
  const { mode, map, characters, settings } = options;
  let session: string, match: string;
  try {
    session = group ??= recordingId();
    match = recordingId();
  } catch {
    queueMicrotask(() => update({ enabled: false, error: '경기 기록을 시작하지 못했습니다. 기기 환경을 확인하세요.' }));
    return;
  }
  const assistance = options.runtime?.assistance;
  const models = [assistance?.timing?.name, assistance?.strategy?.name].filter((v): v is string => !!v);
  const perfect = createAISettings('perfect');
  let round = 0, part = 0, tick = 0, closed = false;
  let observers = [newObserver(), newObserver()];
  let current: Recording | undefined;
  const fail = (reason: string) => {
    closed = true;
    current = undefined;
    update({ enabled: false, error: match.slice(0, 8) + ' 경기 기록 중단 · ' + reason });
  };
  function flush(end: Recording['end'], winner: Recording['winner'] = null) {
    if (!current || closed) return;
    if (status.pending >= 4) { fail('저장 지연'); return; }
    const data = current;
    current = undefined;
    data.end = end; data.winner = winner;
    update({ pending: status.pending + 1 });
    void Promise.resolve().then(() => write(data)).then(() => update({ saved: status.saved + 1 }),
      error => fail(error?.name === 'QuotaExceededError' ? '저장 공간 부족' : '기기 저장 실패'))
      .finally(() => update({ pending: status.pending - 1 }));
  }
  function observe(side: Side, s: Sample) {
    current?.observations.push({ ...s, side, tick, observedTick: Math.max(0, tick - Math.round(s.observationAge / TICK_MS)) });
  }

  const runtime: EngineRuntimeOptions = {
    ...options.runtime,
    onAction: (side, kind) => { current?.actions.push({ side, tick, kind }); },
    assistance: mode === 'single' ? { ...assistance, record: s => observe(2, s) } : undefined,
  };
  return {
    runtime,
    before(state: GameEngineState, step: number) {
      if (closed || !status.enabled) return;
      try {
        if (round !== state.combatVisual.roundId) {
          round = state.combatVisual.roundId; part = 0;
          observers = [newObserver(), newObserver()];
        }
        tick = step;
        current ??= { schema: RECORD_VERSION, rules: RULES, mode, match, group: session, round, part: part++,
          characters, map, difficulty: mode === 'single' ? settings?.difficulty : undefined, models,
          actions: [], observations: [], ticks: tick, end: 'interrupted', winner: null };
        current.ticks = tick;
        if (mode === 'single') return;
        // PvP gets two permitted perspectives, never additional decision controllers.
        const world = { ...state, now: state.now + TICK_MS, deltaTime: TICK_MS, mapId: map };
        for (const side of [1, 2] as const) {
          const tracker = observers[side - 1];
          const sample = perceiveWorld(world, perfect.parameters, tracker.perception, tick * TICK_MS, () => 0.5, side);
          tracker.perception = sample.memory;
          const seen = sample.world;
          tracker.model = observeOpponent(tracker.model, seen.players[2 - side], seen.players[side - 1], seen.now, perfect.parameters.learningOptions);
          const result = advise(seen, seen.now, side, perfect, tracker.model, tracker.prior, { record: s => observe(side, s) });
          tracker.prior = result?.state;
          if (result?.sample) observe(side, result.sample);
        }
      } catch { fail('관측 처리 실패'); }
    },
    after(state: GameEngineState, finished: boolean) {
      if (!current || closed) return;
      if (state.roundWinner) flush(finished ? 'match' : 'round', state.roundWinner);
      else if (tick % 600 === 0) flush('chunk');
    },
    close() { if (current) flush('interrupted'); },
  };
}
export type Recorder = ReturnType<typeof createRecorder>;
