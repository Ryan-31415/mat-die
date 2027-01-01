import { iceMageAvalancheLaunch } from '@/types/projectile';
import { Player } from '@/types/game';
import { nextCombatDiagnostics,recordEntityAction } from '@/ai/diagnostics';
import { createTickRandom,createEngineEntities,type EngineRuntimeOptions } from '@/types/engineRuntime';

import type { GameEngineState } from './state';

type PlayerFlag = 'isAttacking' | 'isDashing' | 'isUsingSkill' | 'isUsingUltimate';
type ScheduledAction =
  | { due: number; kind: 'clear'; owner: 1 | 2; flag: PlayerFlag }
  | { due: number; kind: 'avalanche'; owner: 1 | 2; castAt: number; baseDamage: number; playerKey: string; isClone: boolean };

export function createRoundScheduler(runtime: EngineRuntimeOptions) {
  let pending: ScheduledAction[] = [];
  const clearFlagAt = (due: number, player: Player, flag: PlayerFlag) => {
    if (player.isClone) return;
    pending = pending.filter(action => action.kind !== 'clear' || action.owner !== player.id || action.flag !== flag);
    pending.push({ due, kind: 'clear', owner: player.id, flag });
  };

  function flush(state: GameEngineState, now: number): GameEngineState {
    if (!pending.length) return state;
    const waiting: ScheduledAction[] = [];
    for (const action of pending) {
      if (action.due > now) {
        waiting.push(action);
      } else if (action.kind === 'clear') {
        const players: [Player, Player] = [...state.players];
        players[action.owner - 1] = { ...players[action.owner - 1], [action.flag]: false };
        state = { ...state, players };
      } else {
        const diagnostics = nextCombatDiagnostics(state.diagnostics, false);
        const projectiles = [...state.projectiles];
        for (let i = 0; i < 4; i++) {
          const random = createTickRandom(runtime.random, 'avalanche:' + action.owner + ':' + action.castAt + ':' + i, now);
          const { createProjectile } = createEngineEntities({ now, random: () => random('id') });
          const shot = iceMageAvalancheLaunch(state.players[action.owner - 1], action.baseDamage, i);
          const projectile = createProjectile(shot.type, action.owner, shot.x, shot.y, shot.velocityX, shot.velocityY, shot.damage);
          recordEntityAction(diagnostics, projectile, 'skill', action.playerKey + ':' + action.castAt + ':skill', action.isClone);
          projectiles.push(projectile);
        }
        state = { ...state, diagnostics, projectiles };
      }
    }
    pending = waiting;
    return state;
  }

  return {
    clearFlagAt,
    schedule(action: ScheduledAction) { pending.push(action); },
    flush,
    snapshot() { return pending.slice(); },
    restore(actions: ScheduledAction[]) { pending = actions.slice(); },
    reset() { pending = []; },
  };
}

export type RoundScheduler = ReturnType<typeof createRoundScheduler>;
