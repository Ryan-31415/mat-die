import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { VolcanoEffects } from './VolcanoEffects';

describe('volcano lava glow animation', () => {
  it('runs normally when no simulation time is supplied', () => {
    const { container } = render(<VolcanoEffects />);
    const lava = container.querySelector<HTMLDivElement>('div[style*="pulse"]');
    expect(lava).not.toBeNull();
    expect(lava!.style.animation).toContain('pulse');
    expect(lava!.style.animationPlayState).toBe('');
    expect(lava!.style.animationDelay).toBe('');
  });

  it('samples the glow at the supplied simulation time, including zero', () => {
    const { container, rerender } = render(<VolcanoEffects visualTime={0} />);
    const lava = container.querySelector<HTMLDivElement>('div[style*="pulse"]');
    expect(lava).not.toBeNull();
    expect(lava!.style.animationPlayState).toBe('paused');
    expect(lava!.style.animationDelay).toBe('0ms');

    rerender(<VolcanoEffects visualTime={1200} />);
    expect(lava!.style.animationPlayState).toBe('paused');
    expect(lava!.style.animationDelay).toBe('-1200ms');
  });
});
