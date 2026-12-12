import { describe, it, expect } from 'vitest';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { digest } from './lossless';
import { conditionSchema, validateConditions, validateCheckpoint, score, requirePanelApproval } from './protocol';
import { loadAPI, runShortTransition, runApprovedMatch } from './runner';
import { executeApprovedPanel } from './supervisor';
const spec = JSON.parse(readFileSync('docs/stage5-c0/spec.json', 'utf8'));
const conditions = spec.conditions.map((c: unknown) => conditionSchema.parse(c));
function condition(policy: 'A' | 'S' | 'H', map = 'wasteland', side = 1) {
  return conditions.find(c => c.panel === 'development' && c.policy === policy && c.map === map && c.side === side
    && c.character === (policy === 'H' ? 'hacker' : 'scientist'))!;
}
function comparable(value: ReturnType<typeof runShortTransition>) {
  return { initial: value.initialHash, final: value.finalHash, inputs: value.inputHash, draws: value.drawHash,
    random: value.fixtureMathRandomCalls, completedGames: value.completedGames };
}
function save(name: string, value: unknown) {
  const path = 'docs/stage5-c0/' + name + '.json';
  if (existsSync(path)) { expect(readFileSync(path, 'utf8')).toBe(JSON.stringify(value, null, 2)); return; }
  writeFileSync(path, JSON.stringify(value, null, 2), { flag: 'wx' });
}
describe('Stage 5 preparation only', () => {
  it('freezes complete pairs and blocks unapproved execution', () => {
    validateConditions(conditions); expect(() => validateConditions(conditions.slice(1))).toThrow();
    expect(score(1, 2)).toBe(0); expect(score(2, 2)).toBe(1); expect(score('draw', 1)).toBe(.5);
    expect(validateCheckpoint(conditions, 'fixed', [], 0, 0)).toHaveLength(160);
    const row = { id: conditions[0].id, signature: 'fixed', status: 'complete' as const, winner: 1 as const,
      score: score(1, conditions[0].side) };
    expect(validateCheckpoint(conditions, 'fixed', [row], 10, 0)).toHaveLength(159);
    expect(() => validateCheckpoint(conditions, 'fixed', [row, row], 10, 0)).toThrow();
    expect(() => validateCheckpoint(conditions, 'wrong', [row], 10, 0)).toThrow();
    expect(() => requirePanelApproval(false, false, true)).toThrow();
    expect(() => requirePanelApproval(false, true, false)).toThrow();
    expect(spec.executionApproval).toBeNull(); expect(spec.developmentSeed).not.toBe(spec.holdoutSeed);
    const unapproved = { panel: 'development' as const, reference: '', cpuGatePassed: false, explicitStage5Exception: false };
    expect(() => runApprovedMatch(conditions[0], unapproved, () => {})).toThrow();
    expect(() => executeApprovedPanel(unapproved, 'docs/stage5-c0/forbidden-games')).toThrow();
    expect(existsSync('docs/stage5-c0/forbidden-games')).toBe(false);
  });
  it('hashes undefined, nonfinite values, key order and RNG without JSON loss', () => {
    expect(digest({ a: undefined })).not.toBe(digest({})); expect(digest(Infinity)).not.toBe(digest(null));
    expect(digest(-0)).not.toBe(digest(0)); expect(digest({ a: 1, b: 2 })).not.toBe(digest({ b: 2, a: 1 }));
  });
  for (const policy of ['A', 'S', 'H'] as const) for (const map of ['default', 'wasteland', 'graveyard', 'jungle', 'volcano'])
    for (const side of [1, 2]) it(`${policy}/${map}/${side}: pristine/off/on identical short transitions`, () => {
      const c = condition(policy, map, side), pristine = runShortTransition(c, 'pristine'), off = runShortTransition(c, 'off'), on = runShortTransition(c, 'on');
      expect(comparable(off)).toEqual(comparable(pristine)); expect(comparable(on)).toEqual(comparable(pristine));
    });
  it('repeats initialization and RNG exactly; AI stream does not mutate engine stream generator', () => {
    const c = condition('S'), first = runShortTransition(c, 'on'), second = runShortTransition(c, 'on');
    expect(comparable(second)).toEqual(comparable(first));
    save('repeatability', { first: comparable(first), second: comparable(second) });
    const api = loadAPI('A'), engineRng = api.deterministicEngineRandom(c.seed)!;
    const draw = () => engineRng('combat', 'preflight', 1000016, 0);
    const before = draw(); api.createDifficultySession(1); api.createDifficultySession(999); expect(draw()).toBe(before);
  });
  for (const enemy of ['ninja', 'reaper']) for (const side of [1, 2]) it(`${enemy}/${side}: independent counterpart injection`, () => {
    const c = conditions.find(c => c.panel === 'development' && c.enemy === enemy && c.side === side && c.map === 'wasteland' && c.policy !== 'A')!;
    const off = runShortTransition(c, 'off'), on = runShortTransition(c, 'on');
    expect(comparable(on)).toEqual(comparable(off));
    expect(on.inputs.length).toBeGreaterThan(0);
  });
  for (const [policy, scene] of [['S', 'scientist-release'], ['S', 'scientist-overcharge'], ['H', 'hacker-swap'], ['H', 'hacker-blocker']] as const)
    it(`${scene}: actual events are noninterfering and ID linked`, () => {
      const c = condition(policy, scene === 'hacker-blocker' ? 'jungle' : 'wasteland');
      const pristine = runShortTransition(c, 'pristine', scene, 24), off = runShortTransition(c, 'off', scene, 24), on = runShortTransition(c, 'on', scene, 24);
      expect(comparable(off)).toEqual(comparable(pristine)); expect(comparable(on)).toEqual(comparable(pristine));
      expect(on.completedGames).toBe(0); expect(on.events.length).toBeGreaterThan(0);
      save('scoped-' + scene, { ...on, comparable: comparable(on) });
      if (scene === 'scientist-release') expect(on.observed.scientist.protectedHits).toBeGreaterThan(0);
      if (scene === 'scientist-overcharge') expect(on.observed.scientist.overcharges).toBeGreaterThan(0);
      if (scene === 'hacker-swap') expect(on.observed.confirmedSwaps).toBeGreaterThan(0);
      if (scene === 'hacker-swap') expect(on.observed.attacks.some(a => a.swap && a.actionId && a.decisionKey)).toBe(true);
      if (scene === 'hacker-blocker') { expect(on.observed.attacks.some(a => a.firstContact === 'vine')).toBe(true); expect(on.observed.confirmedSwaps).toBe(0); }
    });
});
