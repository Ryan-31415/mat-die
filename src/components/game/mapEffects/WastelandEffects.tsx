import { stormArrow, stormLabel } from '@/rendering/arena/indicators';
import { memo } from 'react';
import { makeSandParticles } from '@/rendering/arena/particles';
import type { MapEffectsRendererProps } from './props';

const sand = makeSandParticles(731);

export const WastelandEffects = memo(function WastelandEffects({ sandstormActive, sandstormDirection }: Pick<MapEffectsRendererProps, 'sandstormActive' | 'sandstormDirection'>) {
  return (
    <div className="absolute inset-0 pointer-events-none overflow-hidden" data-arena-motion="storm">
      {/* Ambient dust - always present but stronger when active */}
      <div
        className="absolute inset-0 transition-opacity duration-1000"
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
              animation: `sandScroll${sandstormDirection === 'right' ? 'R' : 'L'} 1s linear infinite`,
            }}
          />

          {/* Intense sand cloud overlay */}
          <div
            className={`absolute inset-0 transition-all duration-1000 ${sandstormActive ? 'opacity-100' : 'opacity-0'}`}
            style={{
              background: `linear-gradient(${sandstormDirection === 'right' ? '90deg' : '270deg'},
                rgba(180, 140, 60, 0.4), rgba(200, 160, 80, 0.2), rgba(180, 140, 60, 0.4))`,
              mixBlendMode: 'overlay',
            }}
          />

          {/* Sand particles - increased count */}
          {sand.map((particle, i) => (
            <div
              key={`sand-${i}`}
              className="absolute rounded-full"
              style={{
                width: particle.width,
                height: particle.height,
                background: `rgba(${particle.red}, ${particle.green}, ${particle.blue}, ${particle.opacity})`,
                left: `${particle.x * 100}%`,
                top: `${particle.y * 100}%`,
                boxShadow: '0 0 4px rgba(180, 140, 80, 0.4)',
                animationName: sandstormDirection === 'right' ? 'sandParticleR' : 'sandParticleL',
                animationDuration: `${particle.duration}ms`,
                animationTimingFunction: 'linear',
                animationIterationCount: 'infinite',
                animationDelay: `${particle.delay}ms`,
              }}
            />
          ))}

          <SandstormIndicators sandstormDirection={sandstormDirection} />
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
});

function SandstormIndicators({ sandstormDirection }: Pick<MapEffectsRendererProps, 'sandstormDirection'>) {
  return (
    <>
      {/* Direction Indicator Icon */}
      <div className={`absolute top-24 ${sandstormDirection === 'right' ? 'left-8' : 'right-8'} animate-bounce bg-amber-600/60 p-2 rounded-full border border-amber-400/50 shadow-lg`}>
        <span className="text-2xl">{stormArrow(sandstormDirection)}</span>
      </div>
      <div className="absolute top-24 left-1/2 -translate-x-1/2 bg-amber-900/40 px-4 py-1 rounded-full border border-amber-500/30 backdrop-blur-sm">
        <span className="text-amber-200 font-bold text-sm tracking-widest uppercase">{stormLabel}</span>
      </div>
    </>
  );
}
