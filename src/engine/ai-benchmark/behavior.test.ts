import { expect, it } from 'vitest';
import { behaviorSummary, createBehaviorTracker, recordBehavior } from './behavior.mjs';

it('counts applied trials and their outcomes once even for repeated observations', () => {
  const tracker = createBehaviorTracker();
  const trial = { mode: 'recheck', appliedAt: 17 };
  const hit = { kind: 'repeated-hit', trial };
  const improved = { outcome: 'improved' };
  const timeline = [{ kind: 'losing-exchange' }, hit, hit, improved, improved, { outcome: 'unapplied' }];
  timeline.forEach((tacticalFailure, tick) => recordBehavior(tracker, {
    decisionsMade: tick, observationsTaken: tick, memory: { tacticalFailure },
  }, {}, tick * 17));
  expect(behaviorSummary(tracker).recovery).toEqual({
    applied: 1, rechecks: 1, improved: 1, interrupted: 0, expired: 0,
    repeatedHitEpisodes: 1, losingExchangeEpisodes: 1,
  });
});
