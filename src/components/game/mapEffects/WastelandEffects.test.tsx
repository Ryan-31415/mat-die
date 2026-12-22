import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import MapEffectsRenderer from '../MapEffectsRenderer';
import { createRound } from '@/engine/round';
import { CHARACTERS } from '@/types/game';

describe('wasteland sandstorm rendering', () => {
  it('keeps particle geometry and animation timing across ticks and reverses the animation with the wind', () => {
    const { players } = createRound({ players: [CHARACTERS.archer, CHARACTERS.mage], mapId: 'wasteland', seed: 731, roundTimeLimit: 30 }).state;
    const scene = (now: number, sandstormDirection: 'left' | 'right') => (
      <MapEffectsRenderer now={now} mapId="wasteland" sandstormActive sandstormDirection={sandstormDirection}
        players={players} isRoundActive />
    );
    const { container, rerender } = render(scene(1000, 'right'));
    const particles = () => Array.from(container.querySelectorAll<HTMLDivElement>('div[style*="sandParticle"]'));
    const right = particles();
    expect(right).toHaveLength(40);
    const initialStyles = right.map(node => node.style.cssText);

    rerender(scene(1017, 'right'));
    expect(particles()).toEqual(right);
    expect(particles().map(node => node.style.cssText)).toEqual(initialStyles);

    rerender(scene(1034, 'left'));
    expect(screen.getByText('⬅️')).toBeInTheDocument();
    expect(particles().map(node => node.style.cssText.replace('sandParticleL', 'sandParticleR'))).toEqual(initialStyles);
  });
});
