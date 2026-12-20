import { afterEach, describe, expect, it, vi } from 'vitest';
import { createAISettings } from '@/types/ai';
import { CHARACTERS } from '@/types/game';
import { EMPTY_INPUT } from '@/engine/input';
import { createMatch } from '@/engine/match';
import { createRound } from '@/engine/round';
import { createDifficultySession } from '@/hooks/ai/difficulty';
import { createAILearningSession } from '@/hooks/ai/state';
import type { Recording } from '@/hooks/ai/ml/records';
import { createRecorder, recordingStatus, toggleRecording, startRecordingGroup } from './recorder';

afterEach(() => { toggleRecording(false); startRecordingGroup(); });
const setup = (mode: 'single' | 'multi', save: (r: Recording) => Promise<void>) => {
  const settings = createAISettings('perfect');
  const recorder = createRecorder({ mode, characters: ['rocketeer', 'scientist'], map: 'default', settings }, save);
  const match = createMatch({
    players: [CHARACTERS.rocketeer, CHARACTERS.scientist], gameMode: mode, maxRounds: 1, mapId: 'default',
    seed: 31, startTime: 10000, aiSettings: settings, roundTimeLimit: 5, runtime: recorder?.runtime,
    learning: { ...createAILearningSession(), difficulty: createDifficultySession(732) },
  });
  const step = (i: number) => {
    const keys = { ...EMPTY_INPUT, f: true, h: true, enter: i < 10 };
    recorder?.before(match.round.state, match.round.tick + 1);
    match.step(keys);
    recorder?.after(match.round.state, match.progress.matchWinner !== null);
  };
  return { match, recorder, step };
};

describe('development-only match capture', () => {
  it.each(['single','multi'] as const)('has no effect on %s gameplay or RNG and writes no key input', async mode => {
    const save = vi.fn(async (_r: Recording) => {});
    const off = setup(mode, save);
    expect(off.recorder).toBeUndefined();
    toggleRecording(true);
    const on = setup(mode, save);
    for (let i = 0; i < 40; i++) { off.step(i); on.step(i); }
    expect(on.match.round.state.players).toEqual(off.match.round.state.players);
    expect(on.match.round.state.aiState.learning).toEqual(off.match.round.state.aiState.learning);
    expect(on.match.round.state.aiState.difficulty?.keys).toEqual(off.match.round.state.aiState.difficulty?.keys);
    on.recorder?.close(); on.recorder?.close();
    await vi.waitFor(() => expect(recordingStatus().pending).toBe(0));
    expect(save).toHaveBeenCalledTimes(1);
    const record = save.mock.calls[0][0];
    expect(record.end).toBe('interrupted');
    expect(new Set(record.observations.map(s => s.side))).toEqual(new Set(mode === 'single' ? [2] : [1,2]));
    expect(JSON.stringify(record)).not.toMatch(/keys|backslash|arrowRight|playerName/);
    expect(record.actions.filter(a => a.side === 1 && a.tick === 1).map(a => a.kind)).toEqual(['ultimate','attack']);
    if (mode === 'multi') {
      expect(record.actions.filter(a => a.side === 2).map(a => a.kind)).toEqual(['charge','release']);
      expect(on.match.round.state.evaluationState).toBeUndefined();
    }
  });

  it('commits the final round once and groups rematches until a new game starts', async () => {
    const saves: Recording[] = [];
    toggleRecording(true);
    for (let i = 0; i < 3; i++) {
      if (i === 2) startRecordingGroup();
      const { match, recorder, step } = setup('multi', async record => { saves.push(record); });
      match.round.state.players[1].health = 0;
      step(0);
      recorder?.after(match.round.state, true);
      recorder?.close();
      await vi.waitFor(() => expect(recordingStatus().pending).toBe(0));
    }
    expect(saves.map(r => r.end)).toEqual(['match', 'match', 'match']);
    expect(saves[0].group).toBe(saves[1].group);
    expect(saves[0].match).not.toBe(saves[1].match);
    expect(saves[2].group).not.toBe(saves[1].group);
  });

  it('stops recording on quota failure and lets the game continue', async () => {
    toggleRecording(true);
    const { recorder, step, match } = setup('multi', async () => { throw new DOMException('', 'QuotaExceededError'); });
    step(0);
    recorder!.close();
    await vi.waitFor(() => expect(recordingStatus().pending).toBe(0));
    expect(recordingStatus().enabled).toBe(false);
    expect(recordingStatus().error).toContain('저장 공간 부족');
    step(1);
    expect(match.round.tick).toBe(2);
  });

  it('keeps all events in order across chunk boundaries and does not invent another round at the end', async () => {
    const saves: Recording[] = [];
    toggleRecording(true);
    const { match, recorder } = setup('multi', async r => { saves.push(r); });
    const state = match.round.state;
    recorder!.before(state, 600);
    recorder!.runtime.onAction!(1, 'ultimate');
    recorder!.runtime.onAction!(1, 'attack');
    recorder!.after(state, false);
    recorder!.before(state, 601);
    recorder!.runtime.onAction!(2, 'charge');
    recorder!.after({ ...state, roundWinner: 'draw' }, false);
    recorder!.before({ ...state, isOvertime: true, combatVisual: { ...state.combatVisual, roundId: 2 } }, 1);
    recorder!.after({ ...state, roundWinner: 1 }, true);
    recorder!.close();
    await vi.waitFor(() => expect(recordingStatus().pending).toBe(0));
    expect(saves.map(r => [r.round, r.part, r.end, r.ticks])).toEqual([
      [1,0,'chunk',600], [1,1,'round',601], [2,0,'match',1],
    ]);
    expect(saves.flatMap(r => r.actions.map(a => a.kind))).toEqual(['ultimate','attack','charge']);
  });

  it('records a single scientist release before or after the charge bar visually fills', () => {
    for (const ticks of [94, 112]) {
      const events: string[] = [];
      const round = createRound({ players: [CHARACTERS.archer, CHARACTERS.scientist], mapId: 'default',
        roundTimeLimit: 30, startTime: 10000, seed: 5, runtime: { onAction: (_, kind) => events.push(kind) } });
      for (let t = 0; t < ticks; t++) round.step({ ...EMPTY_INPUT, enter: true });
      round.step(EMPTY_INPUT);
      expect(events).toEqual(['charge', 'release']);
    }
  });

  it('keeps charging, overcharge and shielding separate from held inputs', () => {
    const events: string[] = [];
    const round = createRound({ players: [CHARACTERS.gladiator, CHARACTERS.scientist], mapId: 'default',
      roundTimeLimit: 30, startTime: 10000, seed: 5, runtime: { onAction: (_, kind) => events.push(kind) } });
    for (let tick = 0; tick < 180; tick++) round.step({ ...EMPTY_INPUT, g: true, enter: true });
    expect(events.filter(kind => kind === 'shield')).toHaveLength(1);
    // At 3.3s the shield runs out of mana. Holding it through regeneration
    // causes a second real activation, which must not be deduplicated.
    for (let tick = 180; tick < 242; tick++) round.step({ ...EMPTY_INPUT, g: true, enter: true });
    expect(events.filter(kind => kind === 'shield')).toHaveLength(2);
    expect(events).toContain('charge');
    expect(events).toContain('overcharge');
    expect(events).not.toContain('release');
  });

  it('records silence once even when packet blocking is checked again after movement', () => {
    const events: string[] = [];
    const round = createRound({ players: [CHARACTERS.hacker, CHARACTERS.scientist], mapId: 'default',
      roundTimeLimit: 30, startTime: 10000, seed: 5, runtime: { onAction: (_, kind) => events.push(kind) } });
    round.step({ ...EMPTY_INPUT, enter: true });
    Object.assign(round.state.players[1], { isSilenced: true, silenceDuration: 450 });
    round.step(EMPTY_INPUT);
    round.step(EMPTY_INPUT);
    expect(events).toEqual(['charge', 'cancel']);
  });
});
