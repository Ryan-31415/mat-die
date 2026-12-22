// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { CHARACTERS, PLAYER_SIZE } from '@/types/game';
import { LIGHTNING_WARNING_MS } from '@/types/combatPhysics';
import { createInputBuffer, EMPTY_INPUT } from './input';
import { createRound, LOGIC_TICK_MS, type RoundConfig } from './round';
import { createMatch, scoreRound, initialMatchProgress } from './match';
import { createRealtimeClock } from './realtime';
import { runHeadlessMatch } from './headless';

const base: RoundConfig = { players: [CHARACTERS.gladiator, CHARACTERS.gladiator], roundTimeLimit: 1, seed: 731 };

describe('independent engine', () => {
  it.each([
    [60, 120, 55, 80, 2],
    [55, 80, 60, 120, 1],
    [60, 120, 40, 80, 'draw'],
    [120, 120, 80, 80, 'draw'],
    [0, 120, 1, 80, 2],
  ] as const)('judges timeout using remaining health ratios (%s/%s vs %s/%s)', (hp1, max1, hp2, max2, winner) => {
    const round = createRound(base);
    for (let tick = 0; tick < 59; tick++) round.step(EMPTY_INPUT);
    Object.assign(round.state.players[0], { health: hp1, maxHealth: max1 });
    Object.assign(round.state.players[1], { health: hp2, maxHealth: max2 });
    expect(round.step(EMPTY_INPUT).roundWinner).toBe(winner);
  });

  it('uses remaining health ratios in overtime', () => {
    const round = createRound({ ...base, overtime: true });
    for (let tick = 0; tick < 1799; tick++) round.step(EMPTY_INPUT);
    Object.assign(round.state.players[0], { health: 60, maxHealth: 120 });
    Object.assign(round.state.players[1], { health: 55, maxHealth: 80 });
    expect(round.step(EMPTY_INPUT).roundWinner).toBe(2);
  });

  it('applies the hunter focus damage bonus once to basic pellets', () => {
    const round = createRound({ ...base, players: [CHARACTERS.hunter, CHARACTERS.gladiator], roundTimeLimit: 60 });
    round.step({ ...EMPTY_INPUT, h: true });
    expect(round.state.players[0].hunterFocusedDuration).toBeGreaterThan(0);
    const shots = round.step({ ...EMPTY_INPUT, f: true }).projectiles;
    expect(shots).toHaveLength(5);
    for (const shot of shots) {
      expect(shot.type).toBe('super-bullet');
      expect(shot.damage).toBeCloseTo(CHARACTERS.hunter.attackDamage * .35 * 1.30);
    }
  });

  it('drains gladiator shields smoothly at the same rate and charges only while held', () => {
    const round = createRound({ ...base, roundTimeLimit: 60, collectDiagnostics: true });
    const hold = { ...EMPTY_INPUT, g: true, enter: true };
    const manaPerTick = 40 * LOGIC_TICK_MS / 1000;
    for (let tick = 1; tick <= 60; tick++) {
      const state = round.step(hold);
      for (const player of state.players) {
        expect(player.isShielding).toBe(true);
        expect(player.mana).toBeCloseTo(100 - tick * manaPerTick);
      }
    }
    expect(round.state.diagnostics!.actions[0].defense.mana).toBeCloseTo(40);
    round.step(EMPTY_INPUT);
    expect(round.state.players[0].isShielding).toBe(false);
    const before = round.state.players[0].mana;
    round.step(hold);
    expect(round.state.players[0].mana).toBeCloseTo(before + 6.4 / 60 - manaPerTick);
  });

  it('requires the activation cost and stops the shield when mana runs out', () => {
    const round = createRound({ ...base, roundTimeLimit: 60 });
    round.state.players[0].mana = 3;
    expect(round.step({ ...EMPTY_INPUT, g: true }).players[0].isShielding).toBe(false);
    round.state.players[0].mana = 4.1;
    for (let tick = 0; tick < 7; tick++) {
      expect(round.step({ ...EMPTY_INPUT, g: true }).players[0].isShielding).toBe(true);
    }
    expect(round.state.players[0].mana).toBeCloseTo(0);
    expect(round.step({ ...EMPTY_INPUT, g: true }).players[0].isShielding).toBe(false);
  });

  it('cancels a scientist charge on the tick that lightning stuns them', () => {
    const round = createRound({ ...base, players: [CHARACTERS.scientist, CHARACTERS.gladiator],
      mapId: 'graveyard', roundTimeLimit: 60 });
    const holdSkill = { ...EMPTY_INPUT, g: true };
    const state = round.step(holdSkill);
    const scientist = state.players[0];
    expect(scientist.isChargingSkill).toBe(true);
    state.lightningStrikes.push({ id: 'strike', x: scientist.x + PLAYER_SIZE / 2, targetPlayerId: 1,
      warningStart: state.now - LIGHTNING_WARNING_MS, struck: false });

    const interrupted = round.step(holdSkill);
    expect(interrupted.players[0]).toMatchObject({ isStunned: true, isChargingSkill: false,
      mana: scientist.mana, skillCooldownRemaining: 0 });
    expect(interrupted.players[0].skillChargeStartTime).toBeUndefined();

    let recovered = interrupted;
    for (let tick = 0; tick < 31; tick++) {
      recovered = round.step(EMPTY_INPUT);
      expect(recovered.projectiles.some(p => p.type === 'electric-orb')).toBe(false);
    }
    expect(recovered.players[0].isStunned).toBe(false);
    const restarted = round.step(holdSkill);
    expect(restarted.players[0]).toMatchObject({ isChargingSkill: true, skillChargeStartTime: restarted.now });
  });

  it('cancels a scientist charge when the ice mage passive freezes them', () => {
    const round = createRound({ ...base, players: [CHARACTERS.scientist, CHARACTERS['ice-mage']] });
    const holdSkill = { ...EMPTY_INPUT, g: true };
    const scientist = round.step(holdSkill).players[0];
    expect(scientist.isChargingSkill).toBe(true);
    scientist.freezeGauge = 5;

    const frozen = round.step(holdSkill).players[0];
    expect(frozen).toMatchObject({ isFrozen: true, isChargingSkill: false, skillCooldownRemaining: 0 });
    expect(frozen.skillChargeStartTime).toBeUndefined();
  });

  it.each([30, 60, 90, 0])('uses 30 seconds in overtime with a %s second regular round', roundTimeLimit => {
    const match = createMatch({ ...base, maxRounds: 1, roundTimeLimit });
    match.round.state.players.forEach(player => { player.health = 0; });
    expect(match.step(EMPTY_INPUT)).toEqual([{ type: 'roundEnded', winner: 'draw' }]);
    expect(match.step(EMPTY_INPUT)).toEqual([]);
    match.advanceRound();
    expect(match.round.state.roundTimeRemaining).toBe(30);
    for (let tick = 0; tick < 1799; tick++) expect(match.step(EMPTY_INPUT)).toEqual([]);
    expect(match.step(EMPTY_INPUT)).toEqual([
      { type: 'roundEnded', winner: 'draw' },
      { type: 'matchEnded', winner: 'draw' },
    ]);
    expect(match.step(EMPTY_INPUT)).toEqual([]);
  });

  it('replays a complete seeded match and reports an exhausted tick budget', () => {
    const config = { ...base, maxRounds: 3, gameMode: 'single' as const };
    const run = () => runHeadlessMatch(config, 2400,
      tick => ({ ...EMPTY_INPUT, d: tick % 120 < 40, f: tick % 120 < 60 }));
    const result = run();
    expect(result.complete).toBe(true);
    expect(run()).toEqual(result);
    expect(runHeadlessMatch({ ...config, roundTimeLimit: 0 }, 2)).toMatchObject({ complete: false, ticks: 2 });
  });

  it('retains the score across a tied series and counts the overtime winner once', () => {
    let progress = initialMatchProgress();
    for (const winner of [1, 2, 'draw', 2] as const) progress = scoreRound(progress, winner, 3);
    expect(progress).toEqual({ scores: [1, 2], roundsCompleted: 3, isOvertime: true, matchWinner: 2 });
    expect(scoreRound(progress, 2, 3)).toBe(progress);
  });

  it('freezes pending windows and scheduled combat events while paused', () => {
    const game = createRound(base);
    game.step({ ...EMPTY_INPUT, f: true });
    game.setPaused(true);
    const paused = game.state;
    for (let step = 0; step < 60; step++) expect(game.step(EMPTY_INPUT)).toBe(paused);
    game.setPaused(false);
    for (let step = 0; step < 13; step++) game.step(EMPTY_INPUT);
    expect(game.state.players[0].isAttacking).toBe(false);
    expect(game.tick).toBe(14);
  });

  it('produces identical state with steady and irregular short frames', () => {
    const replay = (frames: number[]) => {
      const game = createRound({ ...base, roundTimeLimit: 5 });
      const clock = createRealtimeClock(0);
      for (const time of frames) {
        const { ticks, pause } = clock.advance(time);
        expect(pause).toBe(false);
        for (let step = 0; step < ticks; step++) game.step({ ...EMPTY_INPUT, d: game.tick < 10 });
      }
      return game.state;
    };
    expect(replay([15, 33, 83, 116, 150, 200, 250, 500 - 1, 500])).toEqual(
      replay(Array.from({ length: 30 }, (_, i) => (i + 1) * 1000 / 60)));
    expect(createRealtimeClock(0, 250).advance(250)).toMatchObject({ pause: true, ticks: 0 });
  });

  it('can run the next tick on input without granting extra simulation ticks', () => {
    const clock = createRealtimeClock(0);
    expect(clock.advance(3).ticks).toBe(0);
    expect(clock.advance(10, true)).toMatchObject({ ticks: 1, lastTickAt: LOGIC_TICK_MS });
    expect(clock.advance(11, true).ticks).toBe(0);
    expect(clock.advance(LOGIC_TICK_MS).ticks).toBe(0);
    expect(clock.advance(2 * LOGIC_TICK_MS).ticks).toBe(1);

    // Even continuous input can lead the wall clock only by the configured window.
    const busyClock = createRealtimeClock(0);
    let total = 0;
    for (let time = 1; time <= 1_000; time++) total += busyClock.advance(time, true).ticks;
    expect(total).toBe(61);
    expect(busyClock.advance(1_250, true)).toMatchObject({ ticks: 0, pause: true });
    busyClock.reset(2_000);
    expect(busyClock.advance(2_002, true).ticks).toBe(1);
    expect(busyClock.advance(2_004, true).ticks).toBe(0);
  });

  it('keeps simultaneous input and samples a complete tap once during catch-up', () => {
    const input = createInputBuffer();
    expect(input.push('f', true, 20)).toBe(true);
    expect(input.push('f', true, 22)).toBe(false);
    input.push('arrowLeft', true, 23);
    input.push('f', false, 24);
    expect(input.read(16)).toBe(EMPTY_INPUT);
    expect(input.read(33)).toMatchObject({ f: true, arrowLeft: true });
    expect(input.read(50)).toMatchObject({ f: false, arrowLeft: true });
    input.push('arrowLeft', false, 55);
    input.push('d', true, 60);
    expect(input.read(56)).toMatchObject({ arrowLeft: false, d: false });
    input.clear();
    expect(input.read(67)).toBe(EMPTY_INPUT);
  });

  it('starts a real attack from a tap that ends before the first tick', () => {
    const round = createRound(base);
    const input = createInputBuffer();
    input.push('f', true, 2);
    input.push('f', false, 6);
    expect(round.step(input.read(LOGIC_TICK_MS)).players[0].isAttacking).toBe(true);
    expect(input.read(2 * LOGIC_TICK_MS).f).toBe(false);
  });
});
