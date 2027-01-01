import { updateControllers } from './round/controllers';
import { updateClones } from './round/clones';
import { visualActorId } from '@/types/combatVisual';
import { advanceCombatVisual } from './combatVisual';
import { Player,PLAYER_SIZE } from '@/types/game';
import type { KeyboardState } from './input';
import {
nextCombatDiagnostics,
observeCombatEvidence,
recordHealthChange,
recordEntityAction,
recordAttackEmission,
finishAllAttacks,
recordAbilityTicks,
type DamageSource,
} from '@/ai/diagnostics';
import { createTickRandom,createEngineEntities } from '@/types/engineRuntime';
import { createSeededEngineRandom } from './random';
import { resetAILearningObservations } from '@/ai/difficulty/state';
import { playerOverlapsRect,reaperContactGeometry } from '@/types/combatPhysics';

import type { GameEngineState,RoundConfig } from './round/state';
import { createInitialEngineState } from './round/initialState';
import { createRoundScheduler } from './round/scheduler';
import { cancelBlockedScientistCharge,updatePlayer } from './round/player';
import { applyDamageRaw } from './round/combat';

import { updateProjectiles } from './round/projectiles';

import { resolveMelee } from './round/melee';

import { updateHazards } from './round/hazards';

import { updateEnvironment } from './round/environment';

export type { GameEngineState, RoundConfig } from './round/state';
export const LOGIC_TICK_MS = 1000 / 60;

export function createRound(config: RoundConfig) {
  const {
    roundTimeLimit, gameMode = 'multi',
    mapId = 'default', aiSettings, seed,
  } = config;
  const runtime = { ...config.runtime, random: config.runtime?.random ?? createSeededEngineRandom(seed) };
  const scheduler = createRoundScheduler(runtime);
  const playerServices = { runtime, scheduler };

  function simulate(prev: GameEngineState, keys: KeyboardState, now: number, deltaTime: number): GameEngineState {
    const timeLimit = prev.isOvertime ? 30 : roundTimeLimit;
    const combatVisual = advanceCombatVisual(prev.combatVisual, deltaTime);
    const diagnostics = nextCombatDiagnostics(prev.diagnostics);
    const evidence = runtime.combatEvidence?.();
    if (diagnostics && evidence) observeCombatEvidence(diagnostics, evidence);
    const random = createTickRandom(runtime?.random, 'engine', now);
    let diagnosticParent: DamageSource | undefined;
    const setDiagnosticParent = (source: DamageSource) => { diagnosticParent = source; };
    const { createProjectile, createHazardZone } = createEngineEntities(
      { now, random: () => random('id') },
      diagnostics ? (entity, kind) => {
        if (diagnosticParent?.action) {
          recordEntityAction(diagnostics, entity, diagnosticParent.action,
            diagnosticParent.actionId ?? entity.id, diagnosticParent.isClone);
          recordAttackEmission(diagnostics, entity, kind, diagnosticParent.action, diagnosticParent.isClone ?? false);
        }
      } : undefined);
    const control = updateControllers({ prev, keys, now, deltaTime, mapId, gameMode, aiSettings, runtime });
    const { p1Keys, p2Keys, evaluationState, learning, controllers, difficulty } = control;
    const applyDamage = (target: Player, damage: number, isHazard = false, source?: DamageSource) => {
      const result = applyDamageRaw(target, damage, isHazard);
      recordHealthChange(diagnostics, target, target.health, result.player.health,
        source ?? { kind: isHazard ? 'zone' : 'direct', ownerId: target.id === 1 ? 2 : 1 }, result);
      return result;
    };

    const setHealth = (target: Player, health: number, source: DamageSource) => {
      recordHealthChange(diagnostics, target, target.health, health, source);
      target.health = health;
    };

    // Update time
    const elapsedSeconds = (now - roundStart) / 1000;
    let newTimeRemaining: number;
    if (timeLimit === 0) {
      newTimeRemaining = 999; // Arbitrary large number for UI, or we can handle it in UI
    } else {
      newTimeRemaining = Math.max(0, timeLimit - elapsedSeconds);
    }

    // Update players
    const p1Result = updatePlayer(
        playerServices,
        now, prev.isOvertime,
      prev.players[0],
      p1Keys,
      deltaTime,
      prev.players[1],
      prev.hazardZones,
      prev.platforms,
      diagnostics,
      undefined,
      combatVisual
    );
    const p2Result = updatePlayer(
        playerServices,
        now, prev.isOvertime,
      prev.players[1],
      p2Keys,
      deltaTime,
      prev.players[0],
      prev.hazardZones,
      prev.platforms,
      diagnostics,
      undefined,
      combatVisual
    );

    const players: [Player, Player] = [p1Result.player, p2Result.player];

    const { nextClones, cloneProjectiles, cloneHitboxes, cloneHazards } = updateClones({
      prev, now, deltaTime, runtime, playerServices, diagnostics, combatVisual, control,
    });

    // Add new clones spawned by players
    nextClones.push(...p1Result.newClones, ...p2Result.newClones);

    let projectiles = [...prev.projectiles, ...p1Result.newProjectiles, ...p2Result.newProjectiles, ...cloneProjectiles];
    const projectileStartPositions = new Map(
      projectiles.map(projectile => [projectile.id, { x: projectile.x, y: projectile.y }])
    );
    let attackHitboxes = [...prev.attackHitboxes, ...p1Result.newHitboxes, ...p2Result.newHitboxes, ...cloneHitboxes];

    // Handle Replacements
    let hazardZones = [...prev.hazardZones];
    const newCoils = [...p1Result.newHazards, ...p2Result.newHazards, ...cloneHazards].filter(h => h.type === 'tesla-coil');
    if (newCoils.length > 0) {
      hazardZones = hazardZones.map(z => {
        if (z.type === 'tesla-coil' && newCoils.some(nc => nc.ownerId === z.ownerId)) {
          return { ...z, duration: 0, createdAt: 0 };
        }
        return z;
      });
    }
    const newTraps = [...p1Result.newHazards, ...p2Result.newHazards, ...cloneHazards].filter(h => h.type === 'bear-trap');
    if (newTraps.length > 0) {
      hazardZones = hazardZones.map(z => {
        if (z.type === 'bear-trap' && newTraps.some(nt => nt.ownerId === z.ownerId)) {
          return { ...z, duration: 0, createdAt: 0 };
        }
        return z;
      });
    }
    hazardZones = [...hazardZones, ...p1Result.newHazards, ...p2Result.newHazards, ...cloneHazards];

    if (diagnostics) {
      const activeIds: string[] = [];
      for (const item of [...projectiles, ...attackHitboxes]) {
        const key = item.ownerId + ':' + item.id;
        activeIds.push(key);
        if (!diagnostics.seenIds.includes(key)) diagnostics.attempts[item.ownerId - 1]++;
      }
      diagnostics.seenIds = activeIds;
      if (diagnostics.hitIds.length > 0) {
        const active = new Set(activeIds);
        diagnostics.hitIds = diagnostics.hitIds.filter(id => active.has(id));
      }
    }
    const brokenVines = new Set<string>();
    const coilDamageMap = new Map<string, number>();

    const projectileUpdate = updateProjectiles({
      projectiles, projectileStartPositions, prev, now, deltaTime, mapId, players, nextClones, attackHitboxes, hazardZones,
      brokenVines, coilDamageMap, diagnostics, random, applyDamage, setHealth, createProjectile, createHazardZone, setDiagnosticParent,
    });
    projectiles = projectileUpdate.projectiles;
    attackHitboxes = projectileUpdate.attackHitboxes;
    const { explosionEffects, emitExplosion } = projectileUpdate;

    attackHitboxes = resolveMelee({ attackHitboxes, now, players, nextClones, hazardZones, coilDamageMap, diagnostics, applyDamage, setHealth });

    hazardZones = updateHazards({ hazardZones, now, platforms: prev.platforms, deltaTime, players, nextClones, random, coilDamageMap, diagnostics, applyDamage, setHealth, createHazardZone, setDiagnosticParent });

    // Reaper Ultimate trail tracking
    for (let i = 0; i < 2; i++) {
      if (players[i].isFlying && players[i].character?.id === 'reaper') {
        // Initialize trail if not exists
        if (!players[i].trailPositions) {
          players[i].trailPositions = [];
        }
        // Leave enough space between echoes so the afterimage reads as a streak.
        const lastTrailTime = players[i].trailPositions[players[i].trailPositions.length - 1]?.timestamp || 0;
        if (now - lastTrailTime >= 80) {
          players[i].trailPositions.push({
            x: players[i].x + PLAYER_SIZE / 2,
            y: players[i].y + PLAYER_SIZE / 2,
            timestamp: now,
          });
          // Keep only the echoes that can still be seen during their 600ms fade.
          if (players[i].trailPositions.length > 8) {
            players[i].trailPositions.shift();
          }
        }
        // Remove old trail positions after their fade completes.
        players[i].trailPositions = players[i].trailPositions.filter(
          pos => now - pos.timestamp < 600
        );
      }
    }

    // Reaper Ultimate contact damage
    for (let i = 0; i < 2; i++) {
      if (players[i].isFlying && players[i].character?.id === 'reaper') {
        const targetIndex = i === 0 ? 1 : 0;
        const target = players[targetIndex];
        // Ultimate damage hitbox is significantly larger (for visual sphere)
        if (playerOverlapsRect(target, reaperContactGeometry(players[i]))) {
          if (!players[i].lastUltTick || now - (players[i].lastUltTick || 0) >= 100) {
            const damageMultiplier = prev.isOvertime ? 2.0 : 1.0;
            const baseDamage = players[i].character.attackDamage * (1 + players[i].damageBoost) * damageMultiplier;
            const ultimateSource: DamageSource = { kind: 'direct', ownerId: players[i].id, action: 'ultimate',
              actionId: diagnostics?.activeActionIds['player:' + players[i].id + ':ultimate'] };
            const damageRes = applyDamage(target, baseDamage * 0.10, true, ultimateSource); // 10% of base damage per tick (Area)
            players[targetIndex] = damageRes.player;
            // Life steal 15 -> 33%
            setHealth(players[i], Math.min(players[i].maxHealth, players[i].health + damageRes.dealt * 0.33), ultimateSource);
            players[i].lastUltTick = now;
            // Slow effect
            players[targetIndex].isSlowed = true;
            players[targetIndex].slowAmount = 0.15;
            players[targetIndex].slowDuration = 500;
          }
        }
      }
    }

    const environment = updateEnvironment({ prev, mapId, players, now, deltaTime, diagnostics, random, brokenVines, projectiles, attackHitboxes, emitExplosion, applyDamage, setHealth });

    // Impacts and map hazards can disable skills after player actions have run.
    for (const player of players) cancelBlockedScientistCharge(player);

    if (diagnostics) {
      const damageThisTick: [number, number] = [0, 1].map(i =>
        diagnostics.effectiveDamage[i] - (prev.diagnostics?.effectiveDamage[i] ?? 0)) as [number, number];
      recordAbilityTicks(diagnostics, prev.players, players,
        [1, 2].map(side => nextClones.some(clone => clone.id === side)) as [boolean, boolean],
        deltaTime, damageThisTick);
    }

    // Check win conditions
    let roundWinner: 1 | 2 | 'draw' | null = null;
    if (players[0].health <= 0 && players[1].health <= 0) roundWinner = 'draw';
    else if (players[0].health <= 0) roundWinner = 2;
    else if (players[1].health <= 0) roundWinner = 1;
    else if (timeLimit > 0 && newTimeRemaining <= 0) {
      const p1Ratio = players[0].health / players[0].maxHealth;
      const p2Ratio = players[1].health / players[1].maxHealth;
      if (Math.abs(p1Ratio - p2Ratio) <= Number.EPSILON) roundWinner = 'draw';
      else roundWinner = p1Ratio > p2Ratio ? 1 : 2;
    }
    if (roundWinner && diagnostics) {
      // Unresolved attacks are finalized; entities still in flight are censored.
      finishAllAttacks(diagnostics, [...projectiles, ...attackHitboxes, ...hazardZones].map(entity => entity.id));
    }

    const liveActors = new Set([...players, ...nextClones].map((p, index) => visualActorId(p, index)));
    for (const actor of Object.keys(combatVisual.sequences)) {
      if (!liveActors.has(actor)) {
        delete combatVisual.sequences[actor];
        delete combatVisual.attacks[actor];
      }
    }
    for (const p of [...players, ...nextClones]) {
      if ((p.character?.id === 'reaper' && p.isFlying) || roundWinner) delete combatVisual.attacks[visualActorId(p)];
    }

    return {
      ...prev,
      now,
      combatVisual,
      ...(evaluationState ? { evaluationState } : {}),
      players,
      aiState: { learning, controllers, ...(difficulty ? { difficulty } : {}) },
      diagnostics,
      clones: nextClones,
      projectiles,
      explosionEffects,
      hazardZones,
      attackHitboxes,
      roundTimeRemaining: newTimeRemaining,
      isRoundActive: !roundWinner,
      roundWinner,
      ...environment,
    };

  }

  let roundStart = config.startTime ?? 10_000;
  let tick = 0;
  let state = createInitialEngineState(config, runtime, roundStart, config.overtime ?? false, undefined, config.roundNumber ?? 1);

  return {
    get state() { return state; },
    get tick() { return tick; },
    snapshot() { return structuredClone(state); },
    checkpoint() { return { state: structuredClone(state), tick, roundStart, pending: scheduler.snapshot() }; },
    restore(point: { state: GameEngineState; tick: number; roundStart: number; pending: ReturnType<typeof scheduler.snapshot> }) {
      state = structuredClone(point.state);
      tick = point.tick;
      roundStart = point.roundStart;
      scheduler.restore(point.pending);
    },
    step(keys: KeyboardState, referenceDeltaMs?: number) {
      if (state.isPaused || !state.isRoundActive) return state;
      tick++;
      const now = referenceDeltaMs === undefined ? roundStart + tick * LOGIC_TICK_MS : state.now + referenceDeltaMs;
      state = scheduler.flush(state, now);
      state = simulate(state, keys, now, referenceDeltaMs ?? LOGIC_TICK_MS);
      state = scheduler.flush(state, now);
      return state;
    },
    reset(overtime = state.isOvertime, matchContext = state.matchContext) {
      roundStart = state.now;
      tick = 0;
      scheduler.reset();
      state = createInitialEngineState({ ...config, matchContext }, runtime, roundStart, overtime, state.evaluationState,
        state.combatVisual.roundId + 1, state.aiState.learning);
      return state;
    },
    setPaused(paused: boolean) {
      if (state.isPaused !== paused) state = { ...state, isPaused: paused, aiState: {
        ...state.aiState, learning: resetAILearningObservations(state.aiState.learning),
      } };
      return state;
    },
  };
}
