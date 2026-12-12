import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { createAISettings } from '@/types/ai';
import { loadFrozenAI } from '@/test/aiBaseline';
import { evaluationController } from '@/test/aiEvaluation';

const before = loadFrozenAI('docs/ai-runs/s4-charge-start-control-001/candidate.cjs');
const after = loadFrozenAI('docs/ai-runs/s4-delayed-entry-control-001/candidate.cjs');
const roots = ['docs/ai-runs/s4-charge-start-divergence-001', 'docs/ai-runs/s4-charge-risk-replay-001'];
const files = roots.flatMap(root => readdirSync(root).filter(name => /-p[12]\.json$/.test(name)).map(name => root + '/' + name));
describe('delayed entry on saved identical-history decision snapshots', () => {
  it.each(files)('%s', path => {
    const saved = JSON.parse(readFileSync(path, 'utf8'));
    const { world, priorExperimental, effectiveSeed, condition } = saved;
    expect(world.players).toHaveLength(2);
    expect([1, 2]).toContain(condition.side);
    expect(priorExperimental.session).toBeDefined();
    const settings = createAISettings('perfect');
    const old = evaluationController(before.api, settings, effectiveSeed, condition.side)
      .step(structuredClone(world), structuredClone(priorExperimental));
    // This catches loss of runtime state or a mistaken after-step replay.
    expect(old.keys).toEqual(saved.experimentalKeys);
    const current = evaluationController(after.api, settings, effectiveSeed, condition.side)
      .step(structuredClone(world), structuredClone(priorExperimental));
    const self = world.players[condition.side - 1], enemy = world.players[condition.side === 1 ? 1 : 0];
    const activeKeys = (keys: typeof old.keys) => Object.entries(keys).filter(([, value]) => value).map(([name]) => name);
    writeFileSync('docs/ai-runs/s4-delayed-entry-snapshots-001/' +
      path.split('/').at(-2) + '-' + path.split('/').at(-1), JSON.stringify({
      source: path, condition, effectiveSeed, beforeBundle: before.hash, afterBundle: after.hash,
      now: world.now, self: { x: self.x, y: self.y, charging: self.isChargingSkill },
      enemy: { x: enemy.x, y: enemy.y, velocityY: enemy.velocityY },
      beforeKeys: activeKeys(old.keys), afterKeys: activeKeys(current.keys),
      beforeGoal: old.state.memory?.goal, afterGoal: current.state.memory?.goal,
      observedJumpCount: current.state.session.model.jumpCount,
      observedJumpCadenceCount: current.state.session.model.jumpCadenceCount,
      note: 'Same permitted history. A changed admission is not proof of final victory or moving-caster forecast accuracy.',
    }, null, 2) + '\n');
  });
});
