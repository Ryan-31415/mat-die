import { render } from '@testing-library/react';
import { expect, it } from 'vitest';
import type { ExplosionEffect } from '@/types/projectile';
import ExplosionRenderer from './ExplosionRenderer';

it('resumes a running explosion at its elapsed time after a renderer switch', () => {
  const effect: ExplosionEffect = {
    id: 'impact', type: 'fireball', x: 120, y: 120, radius: 50, createdAt: 1000, duration: 400,
  };
  const { container, rerender } = render(<ExplosionRenderer effect={effect} isPaused resumeAt={1160} />);
  const flash = container.querySelector<HTMLElement>('.explosion-flash')!;
  expect(flash.style.animationDelay).toBe('-160ms');
  expect(flash.style.animationPlayState).toBe('paused');

  rerender(<ExplosionRenderer effect={effect} isPaused={false} resumeAt={1160} />);
  expect(flash.style.animationDelay).toBe('-160ms');
  expect(flash.style.animationPlayState).toBe('running');
});
