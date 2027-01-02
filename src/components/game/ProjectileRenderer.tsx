import { sampleAnimation } from './visualClock';
import { motionKey } from '@/rendering/arena/playback';
import { rocketLabel } from '@/rendering/arena/indicators';
import { BatArtwork, RocketArtwork } from './projectiles/ProjectileArtwork';
import { getProjectileStyle } from './projectiles/projectileStyle';
import { Projectile } from '@/types/projectile';

interface ProjectileRendererProps {
  sampled?: boolean;
  now?: number;
  projectile: Projectile;
}

const ProjectileRenderer = ({ now = Date.now(), sampled, projectile }: ProjectileRendererProps) => {
  if (projectile.type === 'rocket' || projectile.type === 'homing-rocket') {
    const color = projectile.type === 'rocket' ? '#ef4444' : '#3b82f6';
    const angle = Math.atan2(projectile.velocityY, projectile.velocityX) * 180 / Math.PI;
    return (
      <div className="absolute pointer-events-none" aria-label={rocketLabel(projectile)}
        style={{ left: projectile.x, top: projectile.y, width: projectile.width, height: projectile.height,
          transform: `rotate(${angle}deg)`, filter: projectile.isNapalm ? 'drop-shadow(0 0 6px #f97316)' : undefined }}>
        <RocketArtwork color={color} napalm={projectile.isNapalm} className="w-full h-full overflow-visible" />
      </div>
    );
  }
  // Special case for Archer arrows to have hitbox larger than visual
  if (projectile.type === 'arrow' || projectile.type === 'poison-arrow') {
    const angle = Math.atan2(projectile.velocityY, projectile.velocityX) * (180 / Math.PI);
    return (
      <div
        className="absolute pointer-events-none flex items-center justify-center"
        style={{
          left: projectile.x,
          top: projectile.y,
          width: projectile.width,
          height: projectile.height,
        }}
      >
        <div
          style={{
            width: '48px', // Fixed visual size
            height: '6px',
            backgroundColor: projectile.type === 'arrow' ? '#8B4513' : '#22c55e',
            borderRadius: '2px',
            boxShadow: projectile.type === 'poison-arrow' ? '0 0 8px #22c55e' : 'none',
            transform: `rotate(${angle}deg)`,
          }}
        />
      </div>
    );
  }

  const motion = sampled ? sampleAnimation(now - projectile.createdAt) : undefined;
  if (projectile.type === 'bat') {
    // Calculate rotation angle based on velocity direction
    // SVG bat is facing upward by default, so add 90 degrees to face right
    const angle = Math.atan2(projectile.velocityY, projectile.velocityX) * (180 / Math.PI) + 90;
    return (
      <div
        className="absolute pointer-events-none"
        style={{
          left: projectile.x,
          top: projectile.y,
          width: projectile.width,
          height: projectile.height,
          transform: `rotate(${angle}deg)`,
        }}
      >
        <div className="w-full h-full animate-pulse" style={motion} data-arena-motion={motionKey.projectile(projectile.id)}>
          <BatArtwork className="w-full h-full drop-shadow-[0_0_12px_#312e81]" />
        </div>
      </div>
    );
  }


  return (
    <div
      className="absolute pointer-events-none"
      data-arena-motion={projectile.type === 'electric-orb' ? motionKey.projectile(projectile.id) : undefined}
      style={{
        left: projectile.x,
        top: projectile.y,
        width: projectile.width,
        height: projectile.height,
        ...getProjectileStyle(projectile, now),
        ...(projectile.type === 'electric-orb' ? motion : undefined),
      }}
    />
  );
};

export default ProjectileRenderer;
