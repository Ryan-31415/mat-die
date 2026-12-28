import type { Player } from '@/types/game';
import { PLAYER_SIZE } from '@/types/game';
import type { AIFrame } from '@/ai/observation/world';
import { hazardRisk, navigationGoal, support, type Point } from '@/ai/navigation/navigation';
import { rejectedPlan, type FailureMemory, type FailurePlan } from './failure';
import { CONFIRM_MS, SAMPLE_MS } from './types';

const separation = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

export function failurePlan(state: FailureMemory, frame: AIFrame, self: Player, enemy: Player, ordinary: Point,
  preferred: number, defensive: boolean): FailurePlan | undefined {
  const { now, platforms } = frame.world;
  const safe = (point: Point) => !frame.zones.some(z => z.ownerId !== self.id && hazardRisk(point, z) > 0) &&
    !frame.world.lightningStrikes.some(s => !s.struck && Math.abs(point.x - s.x) < 80);
  if (state.trial) return state.trial.mode === 'move' && safe(state.trial.goal) ? state.trial : undefined;
  if (!state.kind || state.strength < 0.45 || now < state.retryAt) return;
  if (state.kind === 'missed-opportunity' && state.last.overdueJump) {
    const recheck: FailurePlan = { mode: 'recheck', goal: ordinary };
    if (!rejectedPlan(state, recheck)) return recheck;
  }
  if (!defensive && (now - state.last.contactAt < CONFIRM_MS || now - state.readySince < 2 * SAMPLE_MS &&
      state.kind !== 'attack')) return;
  const viable = (goal: Point) => separation(goal, ordinary) >= 12 && safe(goal) &&
    !rejectedPlan(state, { mode: 'move', goal });
  // A preferred kiting distance can exceed our entire attack range. Approach a
  // staging point first, and let the coupled risk check veto even this step.
  const range = self.character!.attackRange;
  const staging = state.last.outOfRange && state.last.distance > range + 2 * PLAYER_SIZE;
  const spacing = defensive ? preferred * 1.25 :
    staging ? Math.min(range + PLAYER_SIZE, preferred * 0.75) :
    Math.min(range * 0.8, preferred * 0.55, Math.abs(enemy.x - self.x) * 0.65);
  const next = navigationGoal(self, enemy, frame, spacing);
  if (viable(next) && separation(next, self) >= 12 &&
      (defensive || separation(next, enemy) < state.last.distance - 12)) return { mode: 'move', goal: next };
  const current = support(self, platforms)?.id;
  const blocked = support(ordinary, platforms)?.id;
  const height = platforms.filter(p => p.id !== current && p.id !== blocked)
    .map(p => ({ x: p.x + (p.width - PLAYER_SIZE) / 2, y: p.y - PLAYER_SIZE }))
    .sort((a, b) => separation(a, enemy) - separation(b, enemy))[0];
  const route = height && navigationGoal(self, height, frame, 0, blocked);
  if (route && viable(route) && (defensive || Math.abs(route.y - enemy.y) < Math.abs(self.y - enemy.y)))
    return { mode: 'move', goal: route };
  if (defensive && viable(self)) return { mode: 'move', goal: { x: self.x, y: self.y } };
}

interface Value {
  risk: number;
  incoming: number;
  commonCost: number;
  endPoint: Point;
}

export function compareFailurePlan(base: Value, next: Value, self: Player, goal: Point, state: FailureMemory,
  defensive: boolean) {
  const strength = state.trial?.strength ?? state.strength;
  const retained = !!state.trial;
  const progress = Math.min(separation(self, goal), separation(base.endPoint, goal)) - separation(next.endPoint, goal);
  const gain = base.commonCost - next.commonCost;
  const safe = Number.isFinite(gain) && next.incoming < self.health && base.incoming < self.health &&
    next.risk < 35 && base.risk < 35 && next.risk <= base.risk + 5 * strength &&
    next.incoming <= base.incoming;
  const score = gain + Math.max(-4, Math.min(4, progress / 6)) * strength;
  // Inside attack range, moving toward a newly chosen point is not in itself
  // an improvement. Defensive changes also need a concrete combat benefit.
  const improvesCombat = gain > 1 || next.risk < base.risk || next.incoming < base.incoming;
  const closesGap = !defensive && state.last.outOfRange && progress >= 4;
  return { adopt: safe && (improvesCombat || closesGap || retained && progress >= 0) &&
    (!defensive || next.risk <= base.risk) && score > (retained ? -0.75 : 0.75),
    score, safe, progress, gain, improvesCombat, closesGap };
}
