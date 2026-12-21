import { Player } from '@/types/game';
import { Projectile,HazardZone,AttackHitbox } from '@/types/projectile';
import { decideAI,emptyAIKeys } from '@/hooks/gameAI';

import type { CombatVisualState } from '@/types/combatVisual';
import type { CombatDiagnostics } from '@/ai/diagnostics';
import type { EngineRuntimeOptions } from '@/types/engineRuntime';
import type { GameEngineState } from './state';
import type { updateControllers } from './controllers';
import { updatePlayer,type PlayerUpdateServices } from './player';

interface CloneUpdate {
  prev: GameEngineState;
  now: number;
  deltaTime: number;
  runtime: EngineRuntimeOptions;
  playerServices: PlayerUpdateServices;
  diagnostics?: CombatDiagnostics;
  combatVisual: CombatVisualState;
  control: ReturnType<typeof updateControllers>;
}

export function updateClones({
  prev, now, deltaTime, runtime, playerServices, diagnostics, combatVisual,
  control: { aiFrame, controllers, evaluationState, learning, worldForEvaluation },
}: CloneUpdate) {
  // Update clones
  const nextClones: Player[] = [];
  const cloneProjectiles: Projectile[] = [];
  const cloneHitboxes: AttackHitbox[] = [];
  const cloneHazards: HazardZone[] = [];

  prev.clones.forEach((clone, index) => {
    if (clone.health <= 0) return;
    // Remove clones after 6 seconds
    if (now - clone.createdAt > 6000) return;

    const target = prev.players[clone.id === 1 ? 1 : 0];

    // Clone AI
    const controllerId = clone.aiControllerId ?? 'clone:' + clone.id + ':' + clone.createdAt + ':' + index;
    const cloneOverride = runtime?.cloneControllers?.[clone.id];
    const decision = runtime.replayCloneInput ? null : cloneOverride && evaluationState?.cloneModels[clone.id]
      ? cloneOverride.decide(worldForEvaluation(), clone, evaluationState.cloneModels[clone.id], prev.aiState.controllers[controllerId])
      : aiFrame ? decideAI(aiFrame, clone, learning.opponents[target.id], prev.aiState.controllers[controllerId]) : null;
    if (decision) controllers[controllerId] = decision.memory;
    let aiKeys = runtime.replayCloneInput?.(controllerId) ?? decision?.keys ?? emptyAIKeys();
    // Disable skills/ultimate for clones
    aiKeys = { ...aiKeys, g: false, h: false, enter: false, backslash: false };

    runtime.recordCloneInput?.(controllerId, aiKeys);

    const cloneRes = updatePlayer(
      playerServices,
        now, prev.isOvertime,
      clone,
      aiKeys,
      deltaTime,
      target,
      prev.hazardZones,
      prev.platforms,
      diagnostics,
      controllerId,
      combatVisual
    );

    nextClones.push({ ...cloneRes.player, aiControllerId: controllerId });
    cloneProjectiles.push(...cloneRes.newProjectiles);
    cloneHitboxes.push(...cloneRes.newHitboxes);
    cloneHazards.push(...cloneRes.newHazards);
  });

  return { nextClones, cloneProjectiles, cloneHitboxes, cloneHazards };
}
