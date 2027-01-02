import { ChevronDown } from 'lucide-react';
import { useId } from 'react';
import { speedFraction } from './spectateSpeed';
import { SPEEDS } from '@/engine/spectate/config';

export default function SpectateSpeedControl({ target, actual, onChange }: {
  target: number;
  actual: number;
  onChange: (speed: number) => void;
}) {
  const readout = useId();
  const angle = Math.PI * (1 - speedFraction(target));
  const progress = 100 * speedFraction(actual);
  const needleX = 30 + Math.cos(angle) * 20;
  const needleY = 28 - Math.sin(angle) * 20;
  return <details className="relative group/speed" onKeyDown={event => { if (event.key === 'Escape' && event.currentTarget.open) { event.currentTarget.open = false; event.currentTarget.querySelector('summary')?.focus(); event.preventDefault(); } }}>
    <summary aria-label="배속 설정" aria-describedby={readout} className="list-none cursor-pointer select-none flex items-center gap-2 rounded-lg border border-border bg-muted/60 px-2.5 py-1.5 text-xs tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-details-marker]:hidden" title="배속 설정: 파란 바늘은 목표, 채워진 원호는 실제 배속">
      <svg aria-hidden="true" viewBox="0 0 60 33" className="w-14 h-8 shrink-0">
        <path d="M5 28 A25 25 0 0 1 55 28" pathLength="100" fill="none" stroke="currentColor" opacity=".17" strokeWidth="5" strokeLinecap="round"/>
        {progress > 0 && <path d="M5 28 A25 25 0 0 1 55 28" pathLength="100" fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="round" strokeDasharray={`${progress} 100`} className="text-emerald-600 dark:text-emerald-400 motion-safe:transition-[stroke-dasharray] duration-300"/>}
        <path d={`M30 28 L${needleX} ${needleY}`} fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" className="text-blue-600 dark:text-blue-400"/>
        <circle cx="30" cy="28" r="3" fill="currentColor" className="text-blue-600 dark:text-blue-400"/>
      </svg>
      <span id={readout} className="grid gap-0.5 leading-tight text-left">
        <span className="font-semibold text-blue-700 dark:text-blue-300">목표 {target}×</span>
        <span className="font-semibold text-emerald-700 dark:text-emerald-300">실제 {actual.toFixed(2)}×</span>
      </span>
      <ChevronDown className="h-3.5 w-3.5 text-muted-foreground group-open/speed:rotate-180" aria-hidden="true"/>
    </summary>
    <div className="absolute z-30 bottom-full left-1/2 -translate-x-1/2 mb-2 w-64 max-w-[calc(100vw-2rem)] rounded-xl border bg-popover p-3 text-popover-foreground shadow-xl">
      <div className="flex items-center justify-between text-sm font-semibold"><span>목표 배속</span><span className="text-blue-700 dark:text-blue-300 tabular-nums">{target}×</span></div>
      <input type="range" className="block h-8 w-full accent-blue-600 [&::-webkit-slider-thumb]:w-4 [&::-moz-range-thumb]:w-4 [&::-moz-range-thumb]:border-0" aria-label="목표 배속" aria-valuetext={`${target}배`} min={0} max={SPEEDS.length - 1} step={1} value={SPEEDS.indexOf(target as typeof SPEEDS[number])} onChange={e => onChange(SPEEDS[Number(e.target.value)])}/>
      <div className="mx-2 flex justify-between text-[10px] tabular-nums text-muted-foreground">
        {SPEEDS.map(speed => (
          <span key={speed} className="flex w-0 flex-col items-center gap-1">
            <span className="h-1.5 w-px bg-current" />
            <span>{speed}×</span>
          </span>
        ))}
      </div>
      <p className="mt-2 border-t pt-2 text-xs text-muted-foreground">실제 배속은 최근 0.5초 기준이에요.</p>
    </div>
  </details>;
}
