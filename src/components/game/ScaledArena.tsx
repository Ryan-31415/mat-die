import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { ARENA } from '@/types/game';

/** Scale presentation only, keeping the engine's coordinate system unchanged. */
export default function ScaledArena({ children, focus = false, preview = false, fitWidth = false }: { children: ReactNode; focus?: boolean; preview?: boolean; fitWidth?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => {
      if (!el.clientWidth) return;
      const available = el.clientWidth / ARENA.width;
      const vertical = Math.max(0.1, (window.innerHeight - 320) / ARENA.height);
      setScale(preview || fitWidth ? available : Math.min(available, focus ? 2 : 1, Math.max(0.65, vertical)));
    };
    measure();
    const observer = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(measure);
    observer?.observe(el);
    window.addEventListener('resize', measure);
    return () => { observer?.disconnect(); window.removeEventListener('resize', measure); };
  }, [focus, preview, fitWidth]);
  return <div ref={ref} className="w-full flex justify-center">
    <div style={{ width: ARENA.width * scale, height: ARENA.height * scale, flexShrink: 0 }}>
      <div style={{ transform: 'scale(' + scale + ')', transformOrigin: 'top left', width: ARENA.width }}>{children}</div>
    </div>
  </div>;
}
