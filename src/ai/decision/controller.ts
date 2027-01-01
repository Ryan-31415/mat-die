import { createFutureTactics } from './futureTactics';
import { combatStrategyValue } from './strategyValue';
import type { DecisionTrace } from './trace';
import { resolveCombatMovement } from '@/ai/decision/resolveCombatMovement';
import { createOpponentForecast, type OpponentForecast } from '@/ai/prediction/opponentForecast';
import { createMovementEvaluator } from '@/ai/decision/movementEvaluation';
import { PLAYER_SIZE,type Player } from '@/types/game';
import { basicMeleeGeometry, playerOverlapsRect, shieldFacesX } from '@/types/combatPhysics';
import type { KeyboardState } from '@/engine/input';
import { createOpponentModel,type Direction,type OpponentModel } from '@/ai/difficulty/learning';
import { createAIMemory,type AIMemory } from '@/ai/difficulty/state';
import { isMelee,selectGoal,support } from '@/ai/navigation/navigation';
import { landingGoal } from '@/ai/navigation/landingGoal';
import { AI_DT, type AIFrame } from '@/ai/observation/world';
import { chooseCombat } from '@/ai/decision/combat';
import { AI_PRESETS,NEUTRAL_AI_TRAITS,type AIDecisionOptions } from '@/types/ai';
import { advancedTactics,saferFacingCandidate,uncertainShotWeight,updateTacticalAdaptation,verticalReversals } from '@/ai/navigation/tacticalAdaptation';
import { archerShotOutcome,type ArcherShotOutcome } from '@/ai/tactics/archerShot';

import { canAdoptStagnationPlan, observeFailure, observeStagnation, stagnationGoal, stagnationPressure } from '@/ai/stagnation/policy';
import { movementKeys, trackStagnation } from '@/ai/stagnation/tracker';
import { rejectPlan, rejectedPlan, trackFailure, recordFailureValue, type PositionValue } from '@/ai/stagnation/failure';
import { compareFailurePlan, failurePlan } from '@/ai/stagnation/alternatives';
import { ATTEMPT_MS, type StagnationKind } from '@/ai/stagnation/types';

export type Action = { direction: Direction; jump: boolean; drop: boolean };
export const emptyAIKeys = (): KeyboardState => ({
  a: false, d: false, w: false, s: false, space: false, f: false, g: false, h: false,
  arrowLeft: false, arrowRight: false, arrowUp: false, arrowDown: false, enter: false, shift: false, backslash: false,
});
export interface AIDecision {
  keys: KeyboardState; memory: AIMemory; risk: number;
  coilDecision?: { coilId: string; reason: 'escape' | 'clear-to-survive';
    predictedDamageBefore: number; predictedDamageAfter: number; manaCost: number; lethalAtMs: number };
}
/** Optional evaluation output built from the actual permitted decision frame.
 * Candidate scores are movement scores, not counterfactual height-goal scores.
 */
export interface PositionDecision {
  now: number; strategy: AIMemory['strategy'];
  tacticalFailure?: { kind?: import('@/ai/stagnation/failure').FailureKind; strength: number;
    mode?: import('@/ai/stagnation/failure').FailurePlan['mode']; adopted: boolean; outcome?: import('@/ai/stagnation/failure').FailureMemory['outcome'] };
  stagnation?: { kind: StagnationKind; ageMs: number; pressure: number; alternateGoal: boolean };
  self: { x: number; y: number; platformId?: string };
  opponent: { x: number; y: number; platformId?: string };
  goal: { x: number; y: number; platformId?: string };
  /** First sample matching existing support tolerance, not exact landing time. */
  forecastLanding?: { x: number; y: number; timeMs: number; platformId: string; confidence: number };
  patterns: { samples: number; jumps: number; jumpCadences: number; reactions: number; reactionJumps: number; turns: number };
  /** Final controller intent before difficulty input precision and delay are applied. */
  executed: { action: Action; attack: boolean; skill: boolean; risk: number };
  movementCandidates: { action: Action; risk: number; benefit: number; score: number }[];
  /** Optional decision-level evidence, not actual engine hit/emission counts. */
  tactical?: { verticalReversals: number; mode?: 'hold-height' | 'reposition'; destination?: { x: number; y: number };
    shotForecasts: number; automaticFireDue: boolean; facingCorrection: boolean; shotOutcome?: ArcherShotOutcome['kind'] };
  /** Historical stage-three sidecars only; the restored policy does not emit this field. */
  rangedWork?: { movementEvaluations: number; scatterCalls: number; rocketCalls: number };
}

export type AIInternalTimingPhase = 'goal' | 'opponentForecast' | 'movementSelection' | 'combatSelection' |
  'combatCoupling' | 'finalization' | 'candidateEvaluation' | 'candidateMotion' | 'candidateThreat' |
  'candidateProjectile' | 'candidateBenefit';
export type AIInternalTimingObserver = (phase: AIInternalTimingPhase, durationMs: number) => void;

/** Deterministic: neither the frame, the learning model nor the prior memory is mutated. */
export function decideAI(frame: AIFrame, player: Player, model: OpponentModel = createOpponentModel(), previous?: AIMemory, options?: AIDecisionOptions,
  diagnosePosition?: (decision: PositionDecision) => void, profile?: AIInternalTimingObserver, trace?: DecisionTrace, receiveForecast?: (forecast: OpponentForecast) => void): AIDecision {
  const parameters = options?.parameters ?? AI_PRESETS.perfect;
  const traits = options?.traits ?? NEUTRAL_AI_TRAITS;
  const prediction = parameters.prediction / 100;
  const learning = parameters.learning / 100;
  if (learning < 1) model = {
    ...model, samples: Math.floor(model.samples.length * learning) ? model.samples.slice(-Math.floor(model.samples.length * learning)) : [],
    turnCount: model.turnCount * learning, jumpCadenceCount: model.jumpCadenceCount * learning,
    reactionCount: model.reactionCount * learning, attackCount: model.attackCount * learning,
  };
  if (learning === 0) model = { ...createOpponentModel(), last: model.last, velocityX: model.velocityX };
  const { world } = frame;
  const { platforms, now, mapId } = world;
  const opponent = world.players[player.id === 1 ? 1 : 0];
  const keys = emptyAIKeys();
  if (!player.character || !opponent.character || player.health <= 0 || opponent.health <= 0) {
    trace?.('decision', { now, reason: 'invalid-or-defeated', keys: { ...keys } });
    return { keys, memory: previous ?? createAIMemory(player, now), risk: 0 };
  }
  const goalStarted = profile ? performance.now() : 0;
  const advanced = advancedTactics(parameters);
  const reversals = advanced && !isMelee(player.character.id) ? verticalReversals(model.samples, now) : 0;
  const situation = combatStrategyValue(world, player, opponent);
  const adaptive = advanced && !isMelee(player.character.id) && !player.isClone &&
    !player.isStunned && !player.isFrozen && !player.rootDuration && !player.isFlying &&
    Math.abs(player.x - opponent.x) >= 180 && situation.low * situation.danger < 0.55 && situation.hold < 0.5;
  const tactical = adaptive ? updateTacticalAdaptation(previous?.tacticalAdaptation, now, player.health, opponent.health,
    reversals >= 2, mapId === 'default', true) : undefined;
  const stationaryStandoff = prediction > 0 && !!frame.forecasts?.opponent.horizonMs &&
    model.behavior?.motion?.direction === 0 && previous?.stagnation?.kind === 'static' && !previous.stagnation.last.waiting;
  const selectedGoal = selectGoal(player, opponent, frame, previous, parameters.character / 100, traits, tactical, trace, situation, stationaryStandoff);
  const { memory, strategy, ninjaSpacing, preferred, protectedGoal } = selectedGoal;
  const observation = options?.stagnationEnabled !== false && !player.isClone
    ? observeStagnation(frame, player, opponent, parameters, trace) : undefined;
  const stagnation = observation && trackStagnation(previous?.stagnation, observation);
  // Copy before recording policy decisions, including duplicate observation timestamps.
  if (stagnation) memory.stagnation = { ...stagnation };
  else delete memory.stagnation;
  const pressure = stagnationPressure(memory.stagnation, frame, player, parameters, traits);
  if (memory.stagnation) memory.stagnation.pressure = pressure;
  const failureMode = options?.tacticalFailure ?? 'active';
  const failure = stagnation && failureMode !== 'off'
    ? trackFailure(previous?.tacticalFailure, observeFailure(frame, player, opponent, model,
      previous, stagnation, strategy, protectedGoal || ninjaSpacing,
      parameters.information.meleeHitboxes && parameters.hiddenAttacks !== 'none',
      parameters.estimation.properties.mode === 'exact'), player.character.attackCooldown) : undefined;
  if (failure) memory.tacticalFailure = failure;
  else delete memory.tacticalFailure;
  const kind = failure?.trial?.kind ?? failure?.kind;
  const defensive = kind === 'pressure' || kind === 'repeated-hit' || kind === 'losing-exchange' ||
    kind === 'retreat' && (failure?.trial?.sample.exposed ?? failure?.last.exposed ?? false);
  // Only the difficulty runner supplies a reversible random stream and
  // confirms which inputs actually reach the engine.
  const active = !!failure && failureMode === 'active' && !!options?.randomPreview;
  const eligible = active && (defensive || traits.aggression > 0) && !failure.last.constrained && !failure.last.waiting &&
    strategy !== 'recover' && strategy !== 'escape' && strategy !== 'flank';
  let tacticalProposal = eligible ? failurePlan(failure, frame, player, opponent, selectedGoal.goal, preferred, defensive) : undefined;
  // Keep B's goal and retry bookkeeping available for an emergency. Only commit
  // that proposal when it is actually considered, never during a tactical trial.
  // A prediction veto cools down the new proposal only. Let the original
  // planner try a safer step on the next observation, without a third pass.
  const reserved = active && (tacticalProposal || failure.trial || failure.outcome);
  const legacyState = reserved ? { ...memory.stagnation! } : memory.stagnation;
  const legacy = legacyState && stagnationGoal(legacyState, pressure, frame, player, opponent,
    selectedGoal.goal, preferred, strategy, ninjaSpacing, protectedGoal);
  const rejected = active && legacy && rejectedPlan(failure, { mode: 'move', goal: legacy }, 'legacy');
  let proposal = tacticalProposal?.goal ?? (reserved || rejected ? undefined : legacy);
  if (!proposal && memory.stagnation) memory.stagnation.pendingAttempt = undefined;
  if (profile) profile('goal', performance.now() - goalStarted);
  if (player.isStunned || player.isFrozen) {
    trace?.('decision', { now, reason: player.isFrozen ? 'frozen' : 'stunned', keys: { ...keys } });
    memory.movement = undefined;
    return { keys, memory, risk: 0 };
  }
  const id = player.character.id;
  const archerTactics = id === 'archer' && parameters.character >= 50;
  const toward: Direction = opponent.x >= player.x ? 1 : -1;
  const forecastStarted = profile ? performance.now() : 0;
  const opponentForecast = model.behavior && prediction > 0 && frame.forecasts?.opponent.horizonMs
    ? createOpponentForecast(frame, player, opponent, model.behavior, learning, parameters.learningOptions.halfLifeMs,
      model.observationAge ?? 0) : undefined;
  const future = options?.futureTactics && opponentForecast
    ? createFutureTactics(frame, player, opponent, opponentForecast, prediction) : undefined;
  if (opponentForecast) receiveForecast?.(opponentForecast);
  // Respect the existing planner's protected destinations and retries.
  // This alternative lasts only for the current observation.
  const landing = !future && opponentForecast && !proposal && !legacy && !reserved && !protectedGoal && !ninjaSpacing &&
    !failure?.last.constrained && !stagnation?.last.waiting && situation.hold < 0.5 && traits.aggression > 0 &&
    (strategy === 'approach' || strategy === 'pressure' || strategy === 'kite')
    ? landingGoal(frame, player, opponent, selectedGoal.goal, preferred, memory.failedPlatform, opponentForecast, prediction)
    : undefined;
  if (landing) proposal = landing.goal;
  const basicReady = player.attackCooldownRemaining <= (opponentForecast && !future && isMelee(id) ? world.deltaTime : 0);
  if (profile && opponentForecast) profile('opponentForecast', performance.now() - forecastStarted);
  function plan(goal: { x: number; y: number }, alternative: boolean, planOptions = options) {
    const recheck = alternative && tacticalProposal?.mode === 'recheck';
    const planModel = recheck ? { ...model, lastJumpAt: undefined } : model;
    const { evaluate, evaluateStep, forecastHorizon, targetAt, canJump, currentPlatform, zones, warnings } = createMovementEvaluator({
      frame, player, opponent, id, model: planModel, goal, strategy, ninjaSpacing, prediction, parameters, traits, options: planOptions, profile, trace,
      opponentForecast: recheck || future ? undefined : opponentForecast,
      stagnationPressure: alternative && !recheck && !landing ? pressure : 0,
    });
    const movementStarted = profile ? performance.now() : 0;
    const candidates: Action[] = [];
    for (const direction of [0, -1, 1] as Direction[]) {
      candidates.push({ direction, jump: false, drop: false });
      if (canJump || player.isFlying) candidates.push({ direction, jump: true, drop: false });
      if (player.isFlying || (currentPlatform?.type === 'one-way' && (goal.y > player.y + 40 || strategy === 'escape' || advanced && id === 'archer' &&
          (player.attackCooldownRemaining <= 300 || (player.archerBurstRemaining ?? 0) > 0 || !!tactical?.mode)) && !player.isJumping)) candidates.push({ direction, jump: false, drop: true });
    }
    const futureMovement = future && !alternative && !recheck && !reserved && !protectedGoal && !ninjaSpacing &&
      strategy !== 'escape' && !player.isShielding && !player.isChargingSkill && future.needsPath();
    const evaluated = candidates.map(action => evaluate(action, undefined, true, undefined, Boolean(futureMovement)));
    let best = evaluated.reduce((a, b) => a.score <= b.score ? a : b);
    const assessFuture = futureMovement && best.risk < 35 && best.incoming < player.health;
    const pathFor = (candidate: typeof best) => (ms: number) => {
      const tracked = candidate.trajectory;
      const step = 1 + Math.round((ms / 1000 - frame.times[1]) / AI_DT);
      return tracked?.[Math.min(tracked.length - 1, Math.max(0, step))] ?? candidate.endPoint;
    };
    if (assessFuture && future) {
      const reference = best;
      const movementValue = (candidate: typeof best) => {
        const path = pathFor(candidate);
        const opening = candidate.outgoing === 0 ? future.futureAttack(path) : 0;
        return 2 * (future.skillRisk(path) * traits.defense - opening * traits.aggression);
      };
      const shortlist = evaluated.filter(c => c !== reference && c.score <= reference.score + 4 &&
        c.incoming <= reference.incoming && c.outgoing >= reference.outgoing && c.risk <= reference.risk + 1 &&
        c.control <= reference.control).sort((a, b) => a.score - b.score).slice(0, 2);
      const referenceValue = shortlist.length ? movementValue(reference) : 0;
      let ranked = reference.score + referenceValue;
      for (const candidate of shortlist) {
        const score = candidate.score + movementValue(candidate);
        if (score < ranked) { best = candidate; ranked = score; }
      }
      if (best !== reference) trace?.('movement', { stage: 'future-tactics', from: reference.action, to: best.action,
        baseline: reference.score, score: ranked, referenceValue });
    }
    const priorMovement = previous?.movement;
    const sameMovementGoal = previous?.goal && memory.goal && previous.strategy === strategy &&
      Math.hypot(previous.goal.x - memory.goal.x, previous.goal.y - memory.goal.y) < 20;
    const forcedMovement = player.rootDuration > 0 || player.isEvading || player.isDashing || player.isFlying ||
      Math.abs(player.knockbackVelocityX) > 1 || Math.abs(player.knockbackVelocityY) > 1;
    if (!alternative && priorMovement && priorMovement.direction && best.action.direction === -priorMovement.direction &&
        now >= priorMovement.selectedAt && now - priorMovement.selectedAt < 100 && !forcedMovement &&
        sameMovementGoal) {
      const retained = evaluated.find(c => c.action.direction === priorMovement.direction &&
        c.action.jump === best.action.jump && c.action.drop === best.action.drop);
      // Re-score the previous direction in the current world. Old scores and
      // future enemy inputs never justify delaying an escape or losing a hit.
      if (retained && retained.score <= best.score + 1 && retained.risk <= best.risk && retained.benefit >= best.benefit) {
        trace?.('movement', { reason: 'direction-retained', score: retained.score, bestScore: best.score });
        best = retained;
      }
    }
    let selectedArcherShot: ArcherShotOutcome | undefined;
    const archerShots = new Map<string, ArcherShotOutcome>();
    const actionKey = (action: Action) => `${action.direction}:${action.jump}:${action.drop}`;
    const shotFor = (candidate: typeof best) => {
      if (!candidate.firePoint) return undefined;
      const key = actionKey(candidate.action);
      const cached = archerShots.get(key);
      if (cached) return cached;
      const { leadMs, ...origin } = candidate.firePoint;
      const shot = archerShotOutcome(frame, player, opponent, origin, leadMs, targetAt, player.archerBurstRemaining > 0);
      archerShots.set(key, shot);
      return shot;
    };
    if (archerTactics && strategy !== 'escape' && !opponent.isInvulnerable && !opponent.isEvading) {
      const initial = best;
      const oldAlternatives = [best,
        evaluated.find(candidate => candidate.action.direction === 0 && candidate.action.jump === best.action.jump && candidate.action.drop === best.action.drop),
        evaluated.find(candidate => candidate.action.direction === toward && candidate.action.jump === best.action.jump && candidate.action.drop === best.action.drop)]
        .filter((candidate): candidate is typeof best => candidate !== undefined);
      // Compare legal vertical alternatives too; cap extra projectile forecasts.
      // Anchor the risk limit to the original movement winner, not the last shot.
      const safe = evaluated.filter(candidate => candidate.firePoint && candidate.risk <= initial.risk + 5);
      const vertical = safe.filter(candidate => candidate.action.jump !== initial.action.jump || candidate.action.drop !== initial.action.drop)
        .sort((a, b) => a.score - b.score);
      const alternatives = advanced
        ? [...new Set([initial, ...vertical.slice(0, 2), ...oldAlternatives, ...safe.sort((a, b) => a.score - b.score)])].slice(0, 6)
        : oldAlternatives;
      const seen = new Set<typeof best>();
      let selectedScore = best.score;
      for (const candidate of alternatives) {
        if (seen.has(candidate) || !candidate.firePoint || candidate.risk > (advanced ? initial.risk : best.risk) + 5) continue;
        seen.add(candidate);
        const shot = shotFor(candidate)!;
        const leadMs = candidate.firePoint.leadMs;
        const preparation = leadMs > world.deltaTime ? 0.45 : 1;
        const confidence = advanced ? uncertainShotWeight(reversals, shot.timeMs) : 1;
        const score = candidate.score - (shot.kind === 'enemy' ? shot.damage * 1.3 * traits.aggression *
          parameters.character / 100 * preparation * confidence : 0);
        if (score < selectedScore || candidate === best) {
          selectedScore = score; best = candidate;
        }
        if (!advanced && candidate === alternatives[0] && (shot.kind === 'enemy' || shot.kind === 'vine')) break;
      }
    }
    // A running burst fires automatically after movement. Select a physically
    // facing candidate only if it does not increase predicted danger.
    const burstDue = archerTactics && player.archerBurstRemaining > 0 && !player.isSilenced &&
      (player.archerBurstCooldown ?? 0) <= world.deltaTime;
    const beforeBurstFacing = best;
    if (burstDue && strategy !== 'escape') {
      const target = targetAt(frame.times[1]);
      best = saferFacingCandidate(best, evaluated, candidate => {
        const origin = candidate.firePoint;
        return !!origin && (Math.abs(target.x - origin.x) < PLAYER_SIZE / 2 ||
          (target.x >= origin.x) === origin.facingRight);
      });
    }
    if (best.firePoint && best.firePoint.leadMs <= world.deltaTime)
      selectedArcherShot = archerShots.get(actionKey(best.action));
    const chosen = { ...best.action };
    // Health-capped damage can be lethal even below the usual threat threshold.
    const threatened = evaluated[0].risk > 35 || evaluated[0].incoming >= player.health;
    const advanceRisk = Math.min(...evaluated.filter(c => c.action.direction === toward).map(c => c.risk));
    const allowLongRange = !isMelee(id) && (mapId === 'volcano' || zones.length > 0 || warnings.length > 0) && advanceRisk > best.risk + 20;
    let facingTarget = chosen.direction === toward || (chosen.direction === 0 && player.facingRight === (toward === 1));
    const stalled = stagnation?.kind === 'static' || stagnation?.kind === 'dynamic';
    const approach = opponentForecast && stalled && pressure > 0 && !defensive && !reserved &&
      !failure?.last.waiting && !failure?.last.constrained && !best.outgoing && situation.hold < 0.5 &&
      (strategy === 'approach' || strategy === 'pressure') && isMelee(id) &&
      Math.sign(goal.x - player.x) === toward && Math.abs(opponent.x - player.x) > player.character!.attackRange + PLAYER_SIZE &&
      !opponent.isShielding && !opponent.isChargingSkill && !frame.paths.some(path => path.projectile.ownerId === opponent.id);
    if (!burstDue && (!facingTarget || approach) && chosen.direction === 0 && !threatened && strategy !== 'escape' &&
        (strategy !== 'flank' || !shieldFacesX(opponent, player.x + PLAYER_SIZE / 2))) {
      let turn = evaluated.find(c => c.action.direction === toward && c.action.jump === chosen.jump && c.action.drop === chosen.drop)!;
      const steeringBat = id === 'reaper' && parameters.character >= 50 && !player.isFlying &&
        frame.paths.some(path => path.projectile.ownerId === player.id && path.projectile.type === 'bat');
      // A full walk can enter a hazard even when turning in place or
      // taking the first step towards the existing goal is safe.
      const movement = parameters.inputs.movement;
      if (!alternative && (approach || stagnation?.kind === 'static') && !stagnation?.last.waiting &&
          !protectedGoal && !ninjaSpacing && strategy !== 'recover' && traits.aggression > 0 &&
          !chosen.jump && !chosen.drop && !forcedMovement && !steeringBat && !player.isShielding && !player.isChargingSkill &&
          !player.isHacked && basicReady && player.isGrounded && opponent.isGrounded &&
          !opponent.isInvulnerable && !opponent.isEvading && !shieldFacesX(opponent, player.x + PLAYER_SIZE / 2) &&
          turn.risk > best.risk + 1 && currentPlatform && support(opponent, platforms) === currentPlatform &&
          (movement.useCommonPrecision ? parameters.precisionMin : movement.precisionMin) === 100 &&
          parameters.observationInterval + parameters.reactionMax +
            (movement.useCommonDelay ? parameters.inputDelayMaxMs : movement.delayMaxMs) <= world.deltaTime &&
          !future && opponentForecast?.hasMotionEvidence && opponentForecast.horizonMs >= 100) {
        const melee = basicMeleeGeometry({ character: player.character, x: player.x, y: player.y, facingRight: toward > 0 });
        const stationary = opponentForecast.at(100).points.reduce((sum, p) =>
          sum + (p.platformId === currentPlatform.id && Math.abs(p.x - opponent.x) < PLAYER_SIZE / 2 &&
            (approach || (melee ? playerOverlapsRect(p, melee) : Math.abs(p.x - player.x) <= player.character!.attackRange)) ? p.weight : 0), 0);
        // Only close a gap if neither resource can support a cast even
        // without intervening spending. Unknown readiness cannot qualify.
        if (stationary * prediction > 0.5 && (!approach ||
            opponentForecast.ability('skill').readyWithoutUseProbability[1] === 0 &&
            opponentForecast.ability('ultimate').readyWithoutUseProbability[1] === 0)) {
          const step = evaluateStep(turn.action);
          if (step.incoming <= best.incoming && step.risk <= best.risk && step.control <= best.control &&
              support(step.endPoint, platforms) === currentPlatform &&
              (!approach || Math.abs(step.endPoint.x - goal.x) < Math.abs(player.x - goal.x))) {
            trace?.('movement', { stage: approach ? 'step-and-stop' : 'turn-and-stop', walkRisk: turn.risk, risk: step.risk, stationary });
            best = turn = step;
          }
        }
      }
      if ((!facingTarget || turn === best) && turn.risk <= best.risk + 1 && (!steeringBat || turn.score <= best.score + 1)) {
        chosen.direction = toward; facingTarget = true;
        if (archerTactics) selectedArcherShot = turn.firePoint && turn.firePoint.leadMs <= world.deltaTime
          ? advanced ? shotFor(turn) : archerShots.get(actionKey(turn.action)) : undefined;
      }
    }
    if (advanced && archerTactics && !selectedArcherShot && !burstDue && basicReady && strategy !== 'escape') {
      const candidate = evaluated.find(c => actionKey(c.action) === actionKey(chosen));
      if (candidate?.firePoint && candidate.firePoint.leadMs <= world.deltaTime) selectedArcherShot = shotFor(candidate);
    }
    if (profile) profile('movementSelection', performance.now() - movementStarted);
    const combatStarted = profile ? performance.now() : 0;
    const executedMovement = assessFuture && future ? evaluated.find(c => actionKey(c.action) === actionKey(chosen)) : undefined;
    const proposedCombat = chooseCombat(frame, player, opponent, planModel, chosen, facingTarget, threatened, strategy, targetAt, allowLongRange, planOptions,
      selectedArcherShot, trace, alternative, id === 'hacker' ? evaluated.find(c => actionKey(c.action) === actionKey(chosen))?.trajectory : undefined, recheck || future ? undefined : opponentForecast,
      future && executedMovement ? { assess: future, path: () => pathFor(executedMovement) } : undefined);
    if (profile) profile('combatSelection', performance.now() - combatStarted);
    const { combat, finalAction, changedSkillMotion, finalRisk, finalMotion, coilDecision } = resolveCombatMovement({
      frame, player, id, traits, evaluated, best, evaluate, combat: proposedCombat, profile,
    });
    trace?.('movement', { alternative, longRangeHold: allowLongRange, proposedSkill: proposedCombat.skill,
      finalSkill: combat.skill, proposedAttack: proposedCombat.attack, finalAttack: combat.attack,
      proposed: { ...proposedCombat.action }, selected: { ...finalAction }, risk: finalRisk, coil: coilDecision?.reason });
    return { evaluate, forecastHorizon, targetAt, currentPlatform, evaluated, best, priorMovement, sameMovementGoal, forcedMovement,
      allowLongRange, combat, finalAction, changedSkillMotion, finalRisk, finalMotion, coilDecision,
      burstDue, beforeBurstFacing, archerShots, selectedArcherShot };
  }
  let alternative = false;
  let tacticalAdopted = false;
  // A rechecked attack is a single input. Observe its outcome without replaying it.
  let tacticalRetained = failure?.trial?.mode === 'recheck';
  let goal = selectedGoal.goal;
  let chosenPlan: ReturnType<typeof plan>;
  let positionValue: PositionValue | undefined;
  const recordPositionValue = (ordinary: ReturnType<typeof plan>) => {
    if (!failure) return;
    const { risk, incoming, outgoing } = ordinary.evaluated[0];
    const attack = basicReady && ordinary.combat.attack &&
      ordinary.finalAction.direction === 0 && !ordinary.finalAction.jump && !ordinary.finalAction.drop;
    positionValue = { risk, incoming, outgoing, attack };
  };
  if (proposal || legacy) {
    // Both plans see the same initial RNG stream. Gameplay uses a seeded preview;
    // callers without a preview share a tape and may consume the longer trial.
    const tape: number[] = [];
    const preview = options?.randomPreview?.();
    const trial = (target: typeof goal, alternate: boolean) => {
      let draws = 0;
      const trialOptions = options && { ...options, random: () => {
        if (draws === tape.length) tape.push((preview ?? options.random)());
        return tape[draws++];
      } };
      return { result: plan(target, alternate, trialOptions), draws };
    };
    const baseline = trial(goal, false);
    chosenPlan = baseline.result;
    let consumed = baseline.draws;
    const ordinary = baseline.result;
    recordPositionValue(ordinary);
    const emergency = ordinary.coilDecision || ordinary.evaluated[0].risk >= 35 || ordinary.evaluated[0].incoming >= player.health;
    if (active && emergency) {
      // The original policy may already have found a different safe dodge
      // through its alternate goal. Do not replace that decision with a retry.
      tacticalProposal = undefined;
      memory.stagnation = legacyState;
      proposal = ordinary.coilDecision ? undefined : legacy;
    } else if (rejected && !reserved) {
      memory.stagnation!.target = undefined;
      memory.stagnation!.targetUntil = undefined;
    }
    const canReposition = !emergency && (ordinary.finalAction.jump || ordinary.finalAction.drop || !ordinary.combat.attack);
    if (proposal && ordinary.finalRisk < 35 && (!landing || canReposition)) {
      const candidate = trial(proposal, true);
      const next = candidate.result;
      const counter = next.combat.attack && !ordinary.combat.attack;
      const comparison = tacticalProposal && failure ? compareFailurePlan(ordinary.finalMotion,
        next.finalMotion, player, proposal, failure, defensive, counter) : undefined;
      const changed = ordinary.finalAction.direction !== next.finalAction.direction ||
        ordinary.finalAction.jump !== next.finalAction.jump || ordinary.finalAction.drop !== next.finalAction.drop;
      const preservesCombat = (!ordinary.combat.attack || next.combat.attack) &&
        (!ordinary.combat.skill || next.combat.skill) && (!ordinary.combat.ultimate || next.combat.ultimate);
      if (comparison) tacticalRetained = !!failure?.trial && comparison.safe && !changed && !next.coilDecision;
      const stopsApproach = defensive && strategy === 'approach' && ordinary.finalAction.direction !== 0 &&
        next.finalAction.direction === 0 && !next.finalAction.jump && !next.finalAction.drop;
      const advances = comparison && comparison.progress >= 4 && comparison.improvesCombat &&
        next.finalAction.direction !== 0 && next.finalRisk <= ordinary.finalRisk;
      const supported = comparison?.supported &&
        (!(stopsApproach || kind === 'pressure') || comparison.safer || counter || advances);
      const holdLedge = landing && changed && preservesCombat && !next.coilDecision &&
        (landing.canAttack || ordinary.finalAction.jump || ordinary.finalAction.drop || next.finalRisk < ordinary.finalRisk ||
          (ordinary.finalAction.direction === toward && next.finalAction.direction !== toward)) &&
        !next.finalAction.jump && !next.finalAction.drop && next.finalRisk <= ordinary.finalRisk &&
        next.finalMotion.incoming <= ordinary.finalMotion.incoming && next.finalMotion.control <= ordinary.finalMotion.control &&
        support(next.finalMotion.endPoint, platforms) === ordinary.currentPlatform;
      const adopt = landing ? holdLedge : comparison ? supported && preservesCombat && !next.coilDecision && (tacticalProposal.mode === 'recheck'
        ? comparison.safe && next.finalRisk <= ordinary.finalRisk && next.combat.attack && !ordinary.combat.attack
        : comparison.adopt && changed) : canAdoptStagnationPlan(ordinary.finalRisk, next.finalRisk);
      if (comparison) trace?.('movement', { stage: 'tactical-failure', ...comparison, changed, kind, adopt, supported, counter,
        mode: tacticalProposal?.mode, preservesCombat,
        baselineRisk: ordinary.finalRisk, candidateRisk: next.finalRisk, goal: proposal });
      if (landing) trace?.('movement', { stage: 'meet-landing', ...landing, goal: { ...landing.goal }, adopt,
        baselineRisk: ordinary.finalRisk, candidateRisk: next.finalRisk });
      if (adopt) {
        tacticalAdopted = !!tacticalProposal;
        chosenPlan = candidate.result;
        consumed = candidate.draws;
        alternative = true;
        goal = proposal;
      }
    }
    if (preview && options) for (let i = 0; i < consumed; i++) options.random();
    if (proposal && !landing && !tacticalProposal && !alternative && memory.stagnation) {
      memory.stagnation.target = undefined;
      memory.stagnation.targetUntil = undefined;
      memory.stagnation.pendingAttempt = undefined;
      memory.stagnation.retryAt = now + 600;
    }
  } else {
    chosenPlan = plan(goal, false);
    recordPositionValue(chosenPlan);
  }
  const { evaluate, forecastHorizon, targetAt, currentPlatform, evaluated, best, priorMovement, sameMovementGoal, forcedMovement,
    allowLongRange, combat, finalAction, changedSkillMotion, finalRisk, finalMotion, coilDecision,
    burstDue, beforeBurstFacing, archerShots, selectedArcherShot } = chosenPlan;
  memory.rangedHold = allowLongRange;
  const finalizationStarted = profile ? performance.now() : 0;
  // This status comes from the matured observation. Failed adaptation uses familiar
  // controls again on this decision, allowing lower tiers to make repeated mistakes.
  const compensate = player.isHacked && (parameters.controlAdaptation === 100 || (options?.random() ?? 0) < parameters.controlAdaptation / 100);
  const direction = compensate ? -finalAction.direction : finalAction.direction;
  const jump = compensate ? finalAction.drop : finalAction.jump, drop = compensate ? finalAction.jump : finalAction.drop;
  if (player.id === 2) {
    keys.arrowLeft = direction < 0; keys.arrowRight = direction > 0; keys.arrowUp = jump; keys.arrowDown = drop;
    keys.shift = combat.attack; keys.enter = combat.skill; keys.backslash = combat.ultimate;
  } else {
    keys.a = direction < 0; keys.d = direction > 0; keys.w = jump; keys.s = drop;
    keys.f = combat.attack; keys.g = combat.skill; keys.h = combat.ultimate;
  }
  if (memory.stagnation) {
    const state = memory.stagnation;
    const movement = movementKeys(keys, player.id === 1 ? 1 : 2);
    const usable = alternative && !landing && !tacticalAdopted && (!player.isHacked || compensate);
    if (state.pendingAttempt && (!usable || !movement.every((key, i) => key === state.pendingAttempt!.movement[i]))) {
      state.pendingAttempt = undefined;
    }
    if (usable && (finalAction.direction !== 0 || finalAction.jump || finalAction.drop) && finalRisk < 35 &&
        state.attemptAt === undefined && state.appliedAt === undefined && !state.targetAttempted) {
      const { endPoint } = evaluate(finalAction, combat.skill, false);
      const progress = Math.hypot(player.x - goal.x, player.y - goal.y) - Math.hypot(endPoint.x - goal.x, endPoint.y - goal.y);
      if (progress >= 4) {
        state.targetAttempted = true;
        state.attempts++;
        state.attemptAt = now;
        state.pendingAttempt = { selectedAt: now, movement };
      }
    }
  }
  if (active) {
    if (tacticalAdopted && tacticalProposal) {
      const movement = movementKeys(keys, player.id);
      memory.tacticalFailure = { ...failure, outcome: undefined, trial: failure.trial
        ? { ...failure.trial, movement }
        : { ...tacticalProposal, kind: failure.kind!, strength: failure.strength, until: now + ATTEMPT_MS,
          selectedAt: now, movement, sample: { ...failure.last, world: undefined, value: positionValue } } };
    } else if (!tacticalRetained && (failure.trial || tacticalProposal)) {
      memory.tacticalFailure = { ...failure, trial: undefined, retryAt: now + 600,
        outcome: failure.trial ? 'interrupted' : failure.outcome,
        rejected: tacticalProposal ? rejectPlan(failure.rejected, tacticalProposal, now + 1800,
          failure.trial?.appliedAt !== undefined) : failure.rejected };
    }
  }
  if (memory.tacticalFailure && positionValue) {
    memory.tacticalFailure = recordFailureValue(memory.tacticalFailure, positionValue);
  }
  if (failure) {
    memory.attackOpportunity = finalMotion.outgoing > 0 || !!selectedArcherShot && selectedArcherShot.kind === 'enemy';
  }
  trace?.('decision', { now, strategy, keys: { ...keys }, action: { ...finalAction }, risk: finalRisk,
    attack: combat.attack, skill: combat.skill, ultimate: combat.ultimate, forcedMovement,
    observed: { self: { x: player.x, y: player.y }, opponent: { x: opponent.x, y: opponent.y }, timeRemaining: world.roundTimeRemaining, knowledge: world.knowledge },
    stagnation: memory.stagnation?.kind, alternative, alternateProposed: !!proposal, archerShot: selectedArcherShot?.kind,
    ...(failure ? { tacticalFailure: {
      kind, strength: failure.trial?.strength ?? failure.strength, mode: memory.tacticalFailure?.trial?.mode,
      misses: failure.misses.length, hits: failure.hits.length, waiting: failure.last.waiting, constrained: failure.last.constrained,
      damage: failure.last.damage, positionValue,
      overdueJump: failure.last.overdueJump, outOfRange: failure.last.outOfRange, readyMs: now - failure.readySince,
      adopted: tacticalAdopted, retained: tacticalRetained, appliedAt: failure.trial?.appliedAt, outcome: memory.tacticalFailure?.outcome,
    } } : {}),
    candidates: evaluated.map(({ action, risk, benefit, score, incoming, outgoing, control }) =>
      ({ action: { ...action }, risk, benefit, score, incoming, outgoing, control })) });
  memory.lastKeys = keys;
  // Combat turns/teleports take precedence and invalidate movement retention.
  memory.movement = !alternative && !forcedMovement && finalAction.direction === best.action.direction && !changedSkillMotion
    ? { direction: best.action.direction, score: best.score, goalSignature: memory.goalSignature,
      selectedAt: priorMovement?.direction === best.action.direction && sameMovementGoal
        ? priorMovement.selectedAt : now }
    : undefined;
  if (diagnosePosition) {
    let forecastLanding: PositionDecision['forecastLanding'];
    let departed = !opponent.isGrounded;
    for (let step = 1; step <= frame.steps && frame.times[step] <= forecastHorizon; step++) {
      const point = targetAt(frame.times[step]), platform = support(point, platforms);
      if (!platform) departed = true;
      else if (departed) {
        forecastLanding = { x: point.x, y: point.y, timeMs: frame.times[step] * 1000,
          platformId: platform.id, confidence: point.confidence };
        break;
      }
    }
    diagnosePosition({ now, strategy,
      ...(failure ? { tacticalFailure: { kind, strength: failure.trial?.strength ?? failure.strength,
        mode: memory.tacticalFailure?.trial?.mode, adopted: tacticalAdopted, outcome: memory.tacticalFailure?.outcome } } : {}),
      ...(memory.stagnation ? { stagnation: { kind: memory.stagnation.kind, ageMs: memory.stagnation.ageMs, pressure,
        alternateGoal: alternative && !landing && tacticalProposal?.mode !== 'recheck' } } : {}),
      self: { x: player.x, y: player.y, platformId: currentPlatform?.id },
      opponent: { x: opponent.x, y: opponent.y, platformId: support(opponent, platforms)?.id },
      goal: { ...goal, platformId: support(goal, platforms)?.id }, forecastLanding,
      patterns: { samples: model.samples.length, jumps: model.jumpCount, jumpCadences: model.jumpCadenceCount,
        reactions: model.reactionCount, reactionJumps: model.reactionJump, turns: model.turnCount },
      ...(advanced || burstDue ? { tactical: { verticalReversals: reversals,
        mode: memory.tacticalAdaptation?.mode,
        destination: memory.tacticalAdaptation?.position ? { x: memory.tacticalAdaptation.position.x, y: memory.tacticalAdaptation.position.y } : undefined,
        shotForecasts: archerShots.size, automaticFireDue: burstDue, facingCorrection: beforeBurstFacing !== best,
        shotOutcome: selectedArcherShot?.kind } } : {}),
      executed: { action: { ...finalAction }, attack: combat.attack, skill: combat.skill, risk: finalRisk },
      movementCandidates: evaluated.map(candidate => ({ action: { ...candidate.action }, risk: candidate.risk,
        benefit: candidate.benefit, score: candidate.score })),
    });
  }
  if (profile) profile('finalization', performance.now() - finalizationStarted);
  return coilDecision ? { keys, memory, risk: finalRisk, coilDecision } : { keys, memory, risk: finalRisk };
}
