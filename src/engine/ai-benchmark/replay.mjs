// Replay re-simulation. A recorded match replays deterministically from the
// packed per-tick inputs alone: the engine is created with the same map,
// characters and seeds, and the merged alias-key state drives both fighters.
import { unpackInputs } from './match.mjs';

const KEY_BITS = ['a', 'd', 'w', 's', 'f', 'g', 'h',
  'arrowLeft', 'arrowRight', 'arrowUp', 'arrowDown', 'enter', 'shift', 'backslash'];

export function inputsToKeys(bits) {
  const keys = { a: false, d: false, w: false, s: false, space: false, f: false, g: false, h: false,
    arrowLeft: false, arrowRight: false, arrowUp: false, arrowDown: false, enter: false, shift: false, backslash: false };
  KEY_BITS.forEach((name, index) => { if (bits[index]) keys[name] = true; });
  return keys;
}

export function unpackReplayInputs(replay) {
  return {
    p1: unpackInputs(replay.p1Inputs, replay.ticks),
    p2: unpackInputs(replay.p2Inputs, replay.ticks),
  };
}

/** Re-simulate one recorded match on the given loaded engine; no AI involved. */
export function resimulateMatch(engine, replay, observe) {
  const inputs = unpackReplayInputs(replay);
  let combat;
  const game = engine.createRound({
    players: [engine.CHARACTERS[replay.p1.character], engine.CHARACTERS[replay.p2.character]],
    gameMode: 'multi', mapId: replay.map, roundTimeLimit: replay.seconds,
    seed: replay.environmentSeed, startTime: replay.startTime, collectDiagnostics: !!observe,
    runtime: {
      ...(observe && { combatEvidence: () => event => combat.push(event) }),
      ...(replay.cloneInputs && { replayCloneInput(id) {
        const inputTick = game.tick - 1;
        const mask = replay.cloneInputs[inputTick]?.[id];
        if (mask === undefined) throw new Error('Missing clone input at tick ' + inputTick);
        return inputsToKeys(KEY_BITS.map((_, bit) => Boolean(mask & (1 << bit))));
      } }),
    },
  });
  for (let tick = 0; tick < inputs.p1.length; tick++) {
    const first = inputsToKeys(inputs.p1[tick]);
    const second = inputsToKeys(inputs.p2[tick]);
    // OR-wise merge: both fighters read disjoint alias sets from one keyboard state.
    const merged = {};
    for (const key of Object.keys(first)) merged[key] = first[key] || second[key];
    if (observe) combat = [];
    game.step(merged);
    observe?.(game.tick, game.state, combat);
    if (!game.state.isRoundActive) break;
  }
  return {
    ticks: game.tick,
    winner: game.state.roundWinner,
    termination: game.state.players.some(p => p.health <= 0) ? 'ko' : 'timeout',
    finalHealth: game.state.players.map(p => p.health),
  };
}
