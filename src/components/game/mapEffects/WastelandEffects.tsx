import type { MapEffectsRendererProps } from './props';
import { sampleAnimation, visualRandom } from '../visualClock';

export function WastelandEffects({ sandstormActive, sandstormDirection, visualTime = 0 }: Pick<MapEffectsRendererProps, 'sandstormActive' | 'sandstormDirection' | 'visualTime'>) {
  return (
    <div className="absolute inset-0 pointer-events-none overflow-hidden">
      {/* Ambient dust - always present but stronger when active */}
      <div
        className="absolute inset-0 "
        style={{
          backgroundColor: 'rgba(180, 140, 80, 0.05)',
          opacity: sandstormActive ? 1 : 0.4
        }}
      />

      {sandstormActive && (
        <>
          {/* Wind lines */}
          <div
            className="absolute inset-0 opacity-40"
            style={{
              background: `repeating-linear-gradient(${sandstormDirection === 'right' ? '90deg' : '270deg'},
                transparent 0, transparent 40px, rgba(200, 170, 100, 0.2) 41px, transparent 44px)`,
              animationName: `sandScroll${sandstormDirection === 'right' ? 'R' : 'L'}`,
              animationDuration: '1s', animationTimingFunction: 'linear', animationIterationCount: 'infinite',
              ...sampleAnimation(visualTime),
            }}
          />

          {/* Intense sand cloud overlay */}
          <div
            className={`absolute inset-0 ${sandstormActive ? 'opacity-100' : 'opacity-0'}`}
            style={{
              background: `linear-gradient(${sandstormDirection === 'right' ? '90deg' : '270deg'},
                rgba(180, 140, 60, 0.4), rgba(200, 160, 80, 0.2), rgba(180, 140, 60, 0.4))`,
              mixBlendMode: 'overlay',
            }}
          />

          {/* Sand particles - increased count */}
          {Array.from({ length: 40 }).map((_, i) => (
            <div
              key={`sand-${i}`}
              className="absolute rounded-full"
              style={{
                width: 2 + visualRandom(i, 0) * 4,
                height: 1 + visualRandom(i, 1) * 2,
                background: `rgba(${200 + visualRandom(i, 2) * 55}, ${160 + visualRandom(i, 3) * 40}, ${100 + visualRandom(i, 4) * 40}, ${0.5 + visualRandom(i, 5) * 0.5})`,
                left: `${visualRandom(i, 6) * 100}%`,
                top: `${visualRandom(i, 7) * 100}%`,
                boxShadow: '0 0 4px rgba(180, 140, 80, 0.4)',
                animationName: `sandParticle${sandstormDirection === 'right' ? 'R' : 'L'}`,
                 animationDuration: `${0.3 + visualRandom(i, 8) * 0.7}s`, animationTimingFunction: 'linear', animationIterationCount: 'infinite',
                ...sampleAnimation(visualTime, visualRandom(i, 9) * 1000),
              }}
            />
          ))}

          {/* Direction Indicator Icon */}
          <div className={`absolute top-24 ${sandstormDirection === 'right' ? 'left-8' : 'right-8'} animate-bounce bg-amber-600/60 p-2 rounded-full border border-amber-400/50 shadow-lg`} style={sampleAnimation(visualTime)}>
            <span className="text-2xl">{sandstormDirection === 'right' ? '➡️' : '⬅️'}</span>
          </div>
          <div className="absolute top-24 left-1/2 -translate-x-1/2 bg-amber-900/40 px-4 py-1 rounded-full border border-amber-500/30 backdrop-blur-sm">
            <span className="text-amber-200 font-bold text-sm tracking-widest uppercase">Sandstorm Active</span>
          </div>
        </>
      )}
      <style>{`
        @keyframes sandParticleR {
          from { transform: translateX(-200px) rotate(0deg); opacity: 0; }
          20% { opacity: 1; }
          80% { opacity: 1; }
          to { transform: translateX(1000px) rotate(360deg); opacity: 0; }
        }
        @keyframes sandParticleL {
          from { transform: translateX(1000px) rotate(0deg); opacity: 0; }
          20% { opacity: 1; }
          80% { opacity: 1; }
          to { transform: translateX(-200px) rotate(-360deg); opacity: 0; }
        }
        @keyframes sandScrollR {
          from { background-position-x: 0; }
          to { background-position-x: 100px; }
        }
        @keyframes sandScrollL {
          from { background-position-x: 0; }
          to { background-position-x: -100px; }
        }
      `}</style>
    </div>
  );
}
