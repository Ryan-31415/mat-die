import type { MapEffectsRendererProps } from './props';
import { sampleAnimation, visualRandom } from '../visualClock';

export function VolcanoEffects({ visualTime = 0 }: Pick<MapEffectsRendererProps, 'players' | 'isRoundActive' | 'visualTime'>) {
  return (
    <div className="absolute inset-0 pointer-events-none overflow-hidden">
      {/* Lava glow at bottom */}
      <div
        className="absolute bottom-0 left-0 right-0"
        style={{
          height: '22px',
          background: 'linear-gradient(to right, #ff4500, #ff6347, #ff4500)',
          boxShadow: '0 -10px 30px rgba(255, 69, 0, 0.4)',
          animation: 'pulse 1.5s infinite',
          ...sampleAnimation(visualTime),
        }}
      />
      {/* Ember particles */}
      {Array.from({ length: 8 }).map((_, i) => (
        <div
          key={`ember-${i}`}
          className="absolute w-1.5 h-1.5 rounded-full"
          style={{
            left: `${5 + i * 12}%`,
            bottom: '22px',
            background: `rgba(255, ${150 + visualRandom(i, 0) * 100}, 50, 0.8)`,
            animation: `float ${2 + i * 0.3}s ease-in-out infinite`,
            ...sampleAnimation(visualTime, i * 400),
          }}
        />
      ))}
      <style>{`
        @keyframes float {
          0% { transform: translateY(0) scale(1); opacity: 0.8; }
          100% { transform: translateY(-30px) scale(0.5); opacity: 0; }
        }
      `}</style>
    </div>
  );
}
