import { motionKey } from '@/rendering/arena/playback';
import { ARENA } from '@/types/game';
import type { MapEffectsRendererProps } from './props';
import { sampleAnimation } from '../visualClock';

export function GraveyardEffects({ now, lightningStrikes, soulZones, visualTime }: Pick<MapEffectsRendererProps, 'now' | 'lightningStrikes' | 'soulZones' | 'visualTime'>) {
  return (
    <div className="absolute inset-0 pointer-events-none overflow-hidden" data-arena-motion="ambient">
      {/* Fog */}
      <div
        className="absolute bottom-0 left-0 right-0 h-24 opacity-30"
        style={{ background: 'linear-gradient(to top, rgba(100, 100, 180, 0.4), transparent)' }}
      />

      {/* Lightning warnings */}
      {lightningStrikes.map(strike => {
        const elapsed = now - strike.warningStart;
        const isWarning = elapsed < 1500;
        const isStriking = elapsed >= 1500 && elapsed < 1700;

        return (
          <div key={strike.id} data-arena-motion={motionKey.warning(strike.id)}>
            {/* Warning indicator */}
            {isWarning && (
              <div
                className="absolute"
                style={{
                  left: strike.x - 20,
                  top: 0,
                  width: 40,
                  height: ARENA.height,
                  background: `rgba(255, 255, 100, ${0.1 + (elapsed / 1500) * 0.2})`,
                  borderLeft: '2px dashed rgba(255, 255, 0, 0.5)',
                  borderRight: '2px dashed rgba(255, 255, 0, 0.5)',
                  animationName: elapsed > 1000 ? 'pulse' : 'none',
                  animationDuration: '0.2s', animationIterationCount: 'infinite',
                  ...(visualTime === undefined ? {} : sampleAnimation(elapsed - 1000)),
                }}
              />
            )}
            {/* Lightning bolt */}
            {isStriking && (
              <div
                className="absolute"
                style={{
                  left: strike.x - 3,
                  top: 0,
                  width: 6,
                  height: ARENA.height,
                  background: 'rgba(255, 255, 255, 0.95)',
                  boxShadow: '0 0 20px rgba(255, 255, 100, 0.8), 0 0 40px rgba(255, 255, 0, 0.5)',
                  zIndex: 50,
                }}
              />
            )}
          </div>
        );
      })}

      {/* Soul zones */}
      {soulZones.map(zone => (
        <div
          key={zone.id} data-arena-motion={motionKey.soul(zone.id)}
          className="absolute rounded-full"
          style={{
            left: zone.x,
            top: zone.y,
            width: zone.width,
            height: zone.height,
            background: 'radial-gradient(circle, rgba(150, 200, 255, 0.3) 0%, rgba(100, 150, 255, 0.1) 60%, transparent 100%)',
            border: '1px solid rgba(150, 200, 255, 0.3)',
            boxShadow: '0 0 15px rgba(150, 200, 255, 0.2)',
            animation: 'pulse 2s ease-in-out infinite',
            ...(visualTime === undefined ? {} : sampleAnimation(now - zone.createdAt)),
          }}
        >
          <div className="absolute inset-0 flex items-center justify-center text-lg opacity-40">
            👻
          </div>
        </div>
      ))}

      {/* Ambient ghost particles */}
      {Array.from({ length: 4 }).map((_, i) => (
        <div
          key={`ghost-${i}`}
          className="absolute w-2 h-2 rounded-full opacity-30"
          style={{
            left: `${15 + i * 22}%`,
            top: `${25 + (i % 3) * 20}%`,
            background: 'rgba(180, 180, 255, 0.5)',
            animation: `float ${3 + i * 0.5}s ease-in-out infinite alternate`,
            ...(visualTime === undefined ? { animationDelay: `${i * 700}ms` } : sampleAnimation(visualTime, i * 700)),
          }}
        />
      ))}
      <style>{`
        @keyframes float {
          0% { transform: translateY(0) scale(1); opacity: 0.3; }
          100% { transform: translateY(-20px) scale(1.2); opacity: 0.6; }
        }
      `}</style>
    </div>
  );
}
