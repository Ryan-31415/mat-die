// @vitest-environment node
import { expect, it } from 'vitest';
import { bundleEngine, loadEngine } from './bundle.mjs';
import { createDetail } from './detail.mjs';
import { MATCH_START_TIME, runMatch } from './match.mjs';
import { resimulateMatch } from './replay.mjs';
import { createPlaybackRound, parseReplay } from '../spectate/playback';
import type { GameEngineState } from '../round/state';

// Current Ninja abilities do not naturally spawn clones. Seed an actual engine
// clone to exercise the existing clone record/replay path deterministically.
function seedClone(state: GameEngineState) {
  state.clones.push({ ...state.players[0], x: 400, y: 200,
    isClone: true, createdAt: MATCH_START_TIME, aiControllerId: 'fixture-clone' });
}

it('records clone inputs at zero-based ticks and replays them in CLI and browser', async () => {
  const engine = loadEngine(await bundleEngine());
  const fixtureEngine = {
    ...engine,
    createRound(config: Parameters<typeof engine.createRound>[0]) {
      const round = engine.createRound(config);
      seedClone(round.state);
      return round;
    },
  };
  const job = {
    id: 0, map: 'default', environmentSeed: 731, seconds: 1,
    p1: { character: 'ninja', difficulty: 'easy', seed: 732 },
    p2: { character: 'archer', difficulty: 'easy', seed: 733 },
    diagnostics: true, replay: true,
  };
  const result = runMatch(fixtureEngine, job, undefined, createDetail(1, 60));
  const replay = { schemaVersion: 1, ...job, startTime: MATCH_START_TIME,
    ...result.replay, winner: result.winner, finalHealth: result.players.map(player => player.health) };
  expect(Object.keys(replay.cloneInputs)).toContain('0');
  expect(replay.cloneInputs['0']).toHaveProperty('fixture-clone');
  expect(replay.cloneInputs[String(replay.ticks - 1)]).toHaveProperty('fixture-clone');
  expect(replay.cloneInputs[String(replay.ticks)]).toBeUndefined();

  const cli = resimulateMatch(fixtureEngine, replay);
  expect(cli).toMatchObject({ ticks: result.ticks, winner: result.winner, finalHealth: replay.finalHealth });

  const player = createPlaybackRound(parseReplay(JSON.parse(JSON.stringify(replay))), 0);
  seedClone(player.state);
  while (!player.ended) player.step();
  expect(player.verify()).toBe(true);
}, 30_000);
