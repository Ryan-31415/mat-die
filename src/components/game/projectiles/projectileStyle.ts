import type { CSSProperties } from 'react';
import type { Projectile } from '@/types/projectile';

export function getProjectileStyle(projectile: Projectile, now: number): CSSProperties {
    switch (projectile.type) {
      case 'fireball':
        if (projectile.isMageUltimateEnhanced) {
          return {
            background: 'radial-gradient(circle, #ffffff, #c4b5fd, #7c3aed)',
            borderRadius: '50%',
            boxShadow: '0 0 25px #a78bfa, 0 0 45px #7c3aed, inset 0 0 10px #ffffff',
          };
        }
        return {
          background: 'radial-gradient(circle, #ffff99, #ff9900, #ff3300)',
          borderRadius: '50%',
          boxShadow: '0 0 25px #ff6600, 0 0 45px #ff0000, inset 0 0 10px #ffff99',
        };
      case 'large-fireball':
        if (projectile.isMageUltimateEnhanced) {
          return {
            background: 'radial-gradient(circle, #ffffff, #c4b5fd, #8b5cf6, #5b21b6)',
            borderRadius: '50%',
            boxShadow: '0 0 40px #a78bfa, 0 0 60px #7c3aed, inset 0 0 20px #ffffff',
          };
        }
        return {
          background: 'radial-gradient(circle, #ffff00, #ffcc00, #ff6600, #ff0000)',
          borderRadius: '50%',
          boxShadow: '0 0 40px #ff6600, 0 0 60px #ff0000, inset 0 0 20px #ffff00',
        };
      case 'meteor':
        if (projectile.isMageUltimateEnhanced) {
          return {
            background: 'radial-gradient(circle, #ffffff, #c4b5fd, #8b5cf6, #5b21b6)',
            borderRadius: '50%',
            boxShadow: '0 0 35px #a78bfa, 0 0 55px #7c3aed, inset 0 0 15px #ffffff',
          };
        }
        return {
          background: 'radial-gradient(circle, #ffff99, #ffcc00, #ff6600, #ff3300)',
          borderRadius: '50%',
          boxShadow: '0 0 35px #ff6600, 0 0 55px #ff0000, inset 0 0 15px #ffff99',
        };
      case 'flask':
        return {
          background: 'radial-gradient(circle, #00ff88, #00dd66, #00aa44, #006633)',
          borderRadius: '50%',
          boxShadow: '0 0 15px #00ff88, 0 0 30px #00dd66, inset 0 0 10px #00ff88',
          transform: `rotate(${now / 10 % 360}deg)`,
        };
      case 'electric-orb': {
        const chargeLevel = projectile.chargeLevel || 0;
        const isMaxCharge = chargeLevel >= 1;
        return {
          background: isMaxCharge
            ? 'radial-gradient(circle, #ffffff, #00ffff, #0000ff)'
            : 'radial-gradient(circle, #ffffff, #00ffff, #0088ff, #0044aa)',
          borderRadius: '50%',
          boxShadow: isMaxCharge
            ? `0 0 45px #00ffff, 0 0 70px #0000ff, inset 0 0 25px #ffffff`
            : `0 0 ${35}px #00ffff, 0 0 ${60}px #0088ff, inset 0 0 20px #ffffff`,
          animation: isMaxCharge ? 'pulse 0.05s infinite' : 'pulse 0.08s infinite',
          border: isMaxCharge ? '2px solid #fff' : 'none',
        };
      }
      case 'bullet':
        return {
          backgroundColor: '#374151', // Dark gray
          borderRadius: '2px',
          boxShadow: '0 0 4px rgba(0,0,0,0.5)',
          transform: `rotate(${Math.atan2(projectile.velocityY, projectile.velocityX) * (180 / Math.PI)}deg)`,
        };
      case 'super-bullet':
        return {
          backgroundColor: '#ff6600', // Orange as requested
          borderRadius: '4px',
          boxShadow: '0 0 4px rgba(0,0,0,0.5)',
          transform: `rotate(${Math.atan2(projectile.velocityY, projectile.velocityX) * (180 / Math.PI)}deg)`,
        };
      case 'snowball':
        return {
          background: 'radial-gradient(circle, #ffffff, #3393c0)',
          borderRadius: '25%',
          boxShadow: '0 0 12px #4bafdd, inset 0 0 6px #ffffff',
        };
      case 'large-snowball':
        return {
          background: 'radial-gradient(circle, #ffffff, #3393c0)',
          borderRadius: '25%',
          boxShadow: '0 0 12px #4bafdd, inset 0 0 6px #ffffff',
        };
      case 'blizzard-stone':
        return {
          background: 'radial-gradient(circle, #e0f7fa, #81d4fa, #29b6f6)',
          borderRadius: '40%', // Irregular jagged shape approximation
          boxShadow: '0 0 15px #4fc3f7, inset 0 0 10px #ffffff',
          transform: `rotate(${now / 5 % 360}deg)`, // Fast spin
        };
      case 'net':
        return {
          background: 'transparent',
          borderRadius: '50%',
          border: '2px solid #8B4513',
          boxShadow: 'inset 0 0 10px #8B4513',
          backgroundImage: 'radial-gradient(#8B4513 1px, transparent 1px)',
          backgroundSize: '8px 8px',
          transform: `rotate(${now / 5 % 360}deg)`,
        };
      case 'hacker-missile':
        return {
          backgroundColor: projectile.isSwapMissile ? '#22d3ee' : '#84cc16', // Cyan when boosted, lime otherwise
          borderRadius: '2px', // Square
          boxShadow: `0 0 8px ${projectile.isSwapMissile ? '#22d3ee' : '#84cc16'}`,
          border: '1px solid #fff',
        };
      default:
        return {
          backgroundColor: '#fff',
          borderRadius: '50%',
        };
    }
}
