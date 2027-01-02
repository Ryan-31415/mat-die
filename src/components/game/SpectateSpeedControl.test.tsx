import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import SpectateSpeedControl from './SpectateSpeedControl';
import { speedFraction } from './spectateSpeed';

describe('spectator speed control', () => {
  it('maps zero and all six speed presets monotonically to the same scale', () => {
    expect([0, 0.25, 0.5, 1, 2, 4, 8].map(speedFraction)).toEqual([0, 1 / 6, 2 / 6, 3 / 6, 4 / 6, 5 / 6, 1]);
    expect(speedFraction(-1)).toBe(0);
    expect(speedFraction(16)).toBe(1);
    expect(speedFraction(Number.NaN)).toBe(0);
  });
  it('displays the requested and measured speeds independently and preserves the target when actual stops', () => {
    const onChange = vi.fn();
    const { rerender } = render(<SpectateSpeedControl target={2} actual={1.25} onChange={onChange}/>);
    expect(screen.getByText('목표 2×')).toBeTruthy();
    expect(screen.getByText('실제 1.25×')).toBeTruthy();
    fireEvent.click(screen.getByLabelText('배속 설정'));
    fireEvent.change(screen.getByRole('slider', { name: '목표 배속' }), { target: { value: '5' } });
    expect(onChange).toHaveBeenCalledWith(8);
    rerender(<SpectateSpeedControl target={2} actual={0} onChange={onChange}/>);
    expect(screen.getByText('목표 2×')).toBeTruthy();
    expect(screen.getByText('실제 0.00×')).toBeTruthy();
  });
});
