import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { SCIENTIST_FULL_CHARGE_MS, SCIENTIST_OVERCHARGE_MS } from '@/game/rules/projectileLaunch';
import { CHARACTERS, createInitialPlayer } from '@/types/game';
import PlayerRenderer from './PlayerRenderer';

describe('scientist charge bar', () => {
  it('shows full charge and the overcharge warning at the engine thresholds', () => {
    const character = CHARACTERS.scientist;
    const player = {
      ...createInitialPlayer(1, character, 0),
      isChargingSkill: true,
      skillChargeStartTime: 0,
    };
    const display = (now: number) => <PlayerRenderer player={player} character={character} now={now} />;
    const { rerender } = render(display(SCIENTIST_FULL_CHARGE_MS / 2));
    const bar = screen.getByRole('progressbar', { name: '전자총 충전' });

    expect(bar).toHaveStyle({ width: '50%', backgroundColor: '#22c55e' });

    rerender(display(SCIENTIST_FULL_CHARGE_MS));
    expect(bar).toHaveStyle({ width: '100%', backgroundColor: '#3b82f6' });

    rerender(display(SCIENTIST_OVERCHARGE_MS - 100));
    expect(bar).toHaveStyle({ width: '100%', backgroundColor: '#ef4444' });

    rerender(<PlayerRenderer player={{ ...player, isChargingSkill: false }} character={character} />);
    expect(screen.queryByRole('progressbar', { name: '전자총 충전' })).not.toBeInTheDocument();
  });
});

it('restores the paused skill pulse after rewinding a spectator frame', () => {
  const character = CHARACTERS.scientist;
  const player = { ...createInitialPlayer(1, character, 0), isChargingSkill: true };
  const display = (time: number) => (
    <PlayerRenderer sampled player={player} character={character} now={10000 + time} visualTime={time} />
  );
  const { container, rerender } = render(display(750));
  const actor = container.querySelector('[data-arena-motion]');
  expect(actor).toHaveStyle({ animationPlayState: 'paused', animationDelay: '-750ms' });
  rerender(display(250));
  expect(actor).toHaveStyle({ animationDelay: '-250ms' });
});
