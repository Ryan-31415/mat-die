import { memo } from 'react';
import { sampleAnimation } from '../visualClock';
import { makeEmberColors } from '@/rendering/arena/particles';

const embers = makeEmberColors(734);

export const VolcanoEffects = memo(function VolcanoEffects({ visualTime }: { visualTime?: number }) {
  return (
    <div className="absolute inset-0 pointer-events-none overflow-hidden" data-arena-motion="ambient">
      {/* Lava glow at bottom */}
      <div
        className="absolute bottom-0 left-0 right-0"
        style={{
          height: '22px',
          background: 'linear-gradient(to right, #ff4500, #ff6347, #ff4500)',
          boxShadow: '0 -10px 30px rgba(255, 69, 0, 0.4)',
          animation: 'pulse 1.5s infinite',
          ...(visualTime === undefined ? {} : sampleAnimation(visualTime)),
          ...sampleAnimation(visualTime),
        }}
      />
      {/* Ember particles */}
      {embers.map((green, i) => (
        <div
          key={`ember-${i}`}
          className="absolute w-1.5 h-1.5 rounded-full"
          style={{
            left: `${5 + i * 12}%`,
            bottom: '22px',
            background: `rgba(255, ${green}, 50, 0.8)`,
            animation: `float ${2 + i * 0.3}s ease-in-out infinite`,
            ...(visualTime === undefined ? { animationDelay: `${i * 400}ms` } : sampleAnimation(visualTime, i * 400)),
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
});
