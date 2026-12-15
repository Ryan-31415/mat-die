import { performance } from 'node:perf_hooks';
import { resolve } from 'node:path';
import { build } from 'esbuild';

const bundle = await build({
  stdin: { contents: "export { CHARACTERS, createInitialPlayer } from './src/types/game'; export { GRAVITY } from './src/types/platform'; export { stepPlayerForces, stepPlayerMovement } from './src/types/combatPhysics';", resolveDir: process.cwd() },
  bundle: true, write: false, platform: 'node', format: 'cjs', alias: { '@': resolve('src') },
});
const module = { exports: {} };
new Function('module', 'exports', bundle.outputFiles[0].text)(module, module.exports);
const { CHARACTERS, createInitialPlayer, GRAVITY, stepPlayerForces, stepPlayerMovement } = module.exports;
const duration = 0.25;
const neutral = { left: false, right: false, jump: false, down: false };
const initialPlayer = { ...createInitialPlayer(1, CHARACTERS.gladiator, 0), y: 50, isGrounded: false };
const expectedY = initialPlayer.y + GRAVITY * duration ** 2 / 2;
function fall(hz) {
  const player = { ...initialPlayer };
  const step = 1000 / hz;
  for (let tick = 1; tick <= hz * duration; tick++) {
    stepPlayerForces(player, step);
    stepPlayerMovement(player, neutral, [], false, step * tick, step);
  }
  return player.y;
}
const measurements = new Map([60, 120, 240].map(hz => [hz, []]));
for (let sample = -1; sample < 5; sample++) {
  for (const [hz, values] of sample % 2 ? [...measurements].reverse() : measurements) {
    const start = performance.now();
    let sum = 0;
    for (let i = 0; i < 10_000; i++) sum += fall(hz);
    if (!Number.isFinite(sum)) throw new Error('Non-finite trajectory');
    if (sample >= 0) values.push(performance.now() - start);
  }
}
console.log(JSON.stringify([...measurements].map(([hz, values]) => ({
  hz, expectedY, simulatedY: fall(hz), positionError: fall(hz) - expectedY, samplesMs: values,
})), null, 2));
