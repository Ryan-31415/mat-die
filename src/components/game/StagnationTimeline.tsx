import { LOGIC_TICK_MS } from '@/engine/round';
import { FAILURE_LABELS, FAILURE_MODES, FAILURE_PHASES, STAGNATION_LABELS, stagnationAt, type StagnationEvents } from '@/engine/spectate/stagnation';

interface Props {
  events: StagnationEvents;
  ticks: number;
  tick: number;
  truncated?: boolean;
  seeking?: boolean;
  onSeek: (tick: number) => void;
}

export default function StagnationTimeline({ events, ticks, tick, truncated, seeking, onSeek }: Props) {
  return <details className="w-full text-xs border rounded p-2">
    <summary className="cursor-pointer">전술적 교착 기록 (AI 관측 기준)</summary>
    {truncated && <p>기록 한도에 도달하여 일부 전환 기록이 생략됐습니다.</p>}
    {events.map((sideEvents, side) => <div key={side} className="mt-2">
      <p>P{side + 1}: {STAGNATION_LABELS[stagnationAt(sideEvents, tick)]}</p>
      <div className="relative h-3 bg-muted rounded overflow-hidden" aria-label={'P' + (side + 1) + ' 교착 타임라인'}>
        {sideEvents.map((event, j) => (event.kind === 'static' || event.kind === 'dynamic') &&
          <button key={event.tick} type="button" disabled={seeking}
            title={(event.tick * LOGIC_TICK_MS / 1000).toFixed(1) + '초: ' + STAGNATION_LABELS[event.kind]}
            aria-label={'P' + (side + 1) + ' ' + STAGNATION_LABELS[event.kind] + ' ' + event.tick + '틱'}
            className={'absolute h-full ' + (event.kind === 'static' ? 'bg-red-500' : 'bg-amber-500')}
            style={{ left: (100 * event.tick / Math.max(1, ticks)) + '%',
              width: (100 * ((sideEvents[j + 1]?.tick ?? ticks) - event.tick) / Math.max(1, ticks)) + '%' }}
            onClick={() => onSeek(event.tick)}/>)}
      </div>
      {sideEvents.some(event => event.failure) && <ol className="max-h-28 overflow-auto">
        {sideEvents.filter(event => event.failure).map(event => <li key={event.tick}>
          <button type="button" disabled={seeking} onClick={() => onSeek(event.tick)}>
            {(event.tick * LOGIC_TICK_MS / 1000).toFixed(1)}초 · {FAILURE_LABELS[event.failure!.kind]}
            {event.failure?.mode && ' · ' + FAILURE_MODES[event.failure.mode]} · {FAILURE_PHASES[event.failure!.phase]}
          </button>
        </li>)}
      </ol>}
    </div>)}
  </details>;
}
