import { createMovementEvaluator } from '@/ai/decision/movementEvaluation';
import { type CharacterType,type Player } from '@/types/game';
import { type AIFrame } from '@/ai/observation/world';
import { chooseCombat,type CombatProposal } from '@/ai/decision/combat';
import { type AITraits } from '@/types/ai';
import { coilExposure,singleCoilSurvivalContext } from '@/ai/tactics/coilClear';

import type { AIDecision,AIInternalTimingObserver } from '@/ai/decision/controller';

type Evaluate = ReturnType<typeof createMovementEvaluator>['evaluate'];
type Candidate = ReturnType<Evaluate>;

interface CombatMovement {
  frame: AIFrame;
  player: Player;
  id: CharacterType;
  traits: AITraits;
  evaluated: readonly Candidate[];
  best: Candidate;
  evaluate: Evaluate;
  combat: ReturnType<typeof chooseCombat>;
  profile?: AIInternalTimingObserver;
}

export function resolveCombatMovement({
  frame, player, id, traits, evaluated, best, evaluate, combat, profile,
}: CombatMovement) {
  const couplingStarted = profile ? performance.now() : 0;
  let coupledMotion: Candidate | undefined;
  let coilDecision: AIDecision['coilDecision'];
  const coilId = id === 'hunter' ? singleCoilSurvivalContext(frame, player) : undefined;
  if (combat.alternatives.length > 1 || coilId) {
    const variants = combat.alternatives.map(proposal => {
      const prior = evaluated.find(c => c.action.direction === proposal.action.direction && c.action.jump === proposal.action.jump && c.action.drop === proposal.action.drop);
      if (prior && !coilId && !proposal.coilClear && proposal.skill === (player.isShielding || player.isChargingSkill))
        return { proposal, motion: prior, score: prior.score - proposal.castValue };
      const motion = evaluate(proposal.action, proposal.skill, false, proposal.coilClear, !!coilId);
      const movementNoise = prior?.noise ?? best.noise;
      return { proposal, motion, score: motion.score + movementNoise - proposal.castValue };
    });
    // Newly proposed coil casts need a survival comparison before they are
    // admitted. Existing rooted rescue remains the primary legal proposal.
    const ordinary = variants.filter((v, index) => index === 0 || !v.proposal.coilClear);
    let selected = ordinary.reduce((a, b) => a.score <= b.score ? a : b);
    if (id === 'scientist' && player.isChargingSkill && !selected.proposal.skill && !selected.proposal.aimedRelease) {
      const saferAim = ordinary.filter(v => v.proposal.aimedRelease && v.motion.risk <= selected.motion.risk);
      if (saferAim.length) selected = saferAim.reduce((a, b) => a.score <= b.score ? a : b);
    }
    if (id === 'scientist' && !player.isChargingSkill && combat.skill) {
      const starting = variants[0], waiting = variants.find(v => !v.proposal.skill);
      // Preserve an admitted charge when risk is equal. Faster travel alone
      // does not erase its offensive opportunity; increased exposure can veto it.
      selected = waiting && traits.defense > 0 && waiting.motion.risk < starting.motion.risk ? waiting : starting;
    }
    if (coilId && selected.motion.trajectory) {
      let before = coilExposure(frame, player, coilId, selected.motion.trajectory, selected.proposal.coilClear);
      // Proactive movement may already avoid a lethal beam. Compare with
      // staying put so a free escape retains priority over an incidental cast.
      if (!before.uncertain && before.lethalAtMs === undefined && !selected.proposal.coilClear &&
          (selected.proposal.action.direction || selected.proposal.action.jump || selected.proposal.action.drop)) {
        const idle = evaluate({ direction: 0, jump: false, drop: false }, false, false, undefined, true);
        before = coilExposure(frame, player, coilId, idle.trajectory ?? []);
      }
      if (!before.uncertain && before.lethalAtMs !== undefined && player.attackCooldownRemaining > before.lethalAtMs) {
        const escapes = evaluated.map(candidate => {
          const motion = evaluate(candidate.action, false, false, undefined, true);
          const exposure = coilExposure(frame, player, coilId, motion.trajectory ?? []);
          const proposal: CombatProposal = { action: candidate.action, attack: false, skill: false, castValue: 0 };
          return { proposal, motion, exposure, score: motion.score + candidate.noise };
        }).filter(v => !v.exposure.uncertain && v.exposure.lethalAtMs === undefined);
        const clears = variants.filter(v => v.proposal.coilClear && v.motion.trajectory).map(v => ({ ...v,
          exposure: coilExposure(frame, player, coilId, v.motion.trajectory ?? [], v.proposal.coilClear) }))
          .filter(v => !v.exposure.uncertain && v.exposure.lethalAtMs === undefined && !v.exposure.blastContact);
        // Prefer a predicted safe, free movement over spending a skill. Among
        // equal resource alternatives use the existing movement score unchanged.
        const safe = escapes.length ? escapes : clears;
        if (safe.length) {
          const saved = safe.reduce((a, b) => a.score <= b.score ? a : b);
          selected = saved;
          coilDecision = { coilId, reason: saved.proposal.skill ? 'clear-to-survive' : 'escape',
            predictedDamageBefore: before.damage, predictedDamageAfter: saved.exposure.damage,
            manaCost: saved.proposal.skill ? player.character.skill.manaCost : 0, lethalAtMs: before.lethalAtMs };
        }
      }
      if (!coilDecision && selected.proposal.coilClear && selected.motion.trajectory) {
        const held = coilExposure(frame, player, coilId, selected.motion.trajectory);
        const cleared = coilExposure(frame, player, coilId, selected.motion.trajectory, selected.proposal.coilClear);
        if (!held.uncertain && held.lethalAtMs !== undefined && !cleared.uncertain &&
            cleared.lethalAtMs === undefined && !cleared.blastContact) coilDecision = {
          coilId, reason: 'clear-to-survive', predictedDamageBefore: held.damage,
          predictedDamageAfter: cleared.damage, manaCost: player.character.skill.manaCost, lethalAtMs: held.lethalAtMs };
      }
    }
    combat = { ...combat, ...selected.proposal };
    coupledMotion = selected.motion;
  }
  const finalAction = combat.action;
  const changedMovement = finalAction.direction !== best.action.direction || finalAction.jump !== best.action.jump || finalAction.drop !== best.action.drop;
  const changedSkillMotion = id === 'gladiator' && combat.skill !== player.isShielding || id === 'ninja' && combat.skill ||
    id === 'scientist' && (combat.skill || player.isChargingSkill);
  // Re-evaluation must not consume another personality/noise sample. Combat
  // proposals are immutable; the reported risk belongs to the executed intent.
  const finalMotion = coupledMotion ?? (changedSkillMotion ? evaluate(finalAction, combat.skill, false)
    : changedMovement ? evaluated.find(c => c.action.direction === finalAction.direction && c.action.jump === finalAction.jump && c.action.drop === finalAction.drop)
      ?? evaluate(finalAction, combat.skill, false) : best);
  const finalRisk = finalMotion.risk;
  if (profile) profile('combatCoupling', performance.now() - couplingStarted);
  return { combat, finalAction, changedSkillMotion, finalRisk, finalMotion, coilDecision };
}
