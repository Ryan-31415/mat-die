// Browser benchmark fixtures only. Build a real tick, then overlay rare simultaneous visual states.
import { createRound } from './round';
import { EMPTY_INPUT } from './input';
import { CHARACTERS } from '../types/game';
import { createHazardZone, createProjectile } from '../types/projectile';

export function compositeEffects(now, age) {
  const context = { now: Math.round((now - age) / 10) * 10, random: () => 0.5 };
  const zone = (type, x, y) => createHazardZone(type, 1, x, y, 5, 3000, context);
  return {
    hazardZones: [
      { ...zone('tesla-coil', 230, 350), lastAttack: now - age, lastAttackTarget: { x: 400, y: 315 } },
      { ...zone('packet-block-zone', 485, 245), width: 160, height: 180 },
      zone('toxic-pool', 250, 425), zone('fire-pool', 60, 412),
    ],
    explosionEffects: ['fireball', 'electric-orb', 'flask', 'large-fireball'].map((type, i) => ({
      id: 'burst-' + context.now + '-' + i, type, x: 134 + i * 172, y: 210, radius: 82, duration: 400,
      createdAt: now - age, isMageUltimateEnhanced: i === 3,
    })),
    projectiles: ['arrow', 'poison-arrow', 'fireball', 'large-fireball', 'meteor', 'flask',
      'electric-orb', 'bullet', 'super-bullet', 'bat', 'snowball', 'large-snowball',
      'blizzard-stone', 'net', 'hacker-missile', 'hacking', 'rocket', 'homing-rocket'].map((type, i) =>
      createProjectile(type, 1, 60 + (i % 9) * 84, i < 9 ? 54 : 128, 8, -2, 10, context)),
  };
}

export function fixture(name) {
  const [mapId, kind = ''] = name.split('/');
  const pairMatch = /^(pair|idle|reverse|flash|action)(\d)(?:-(\d+))?$/.exec(kind);
  const actionTicks = Number(pairMatch?.[3] ?? 0);
  const pair = pairMatch ? Number(pairMatch[2]) : null;
  const actors = pair === null ? [CHARACTERS.archer, CHARACTERS.mage]
    : Object.values(CHARACTERS).slice(pair * 2, pair * 2 + 2);
  const round = createRound({ players: actors, roundTimeLimit: 60, mapId, seed: 731, startTime: 1700000000000 });
  const tick = 180 + actionTicks;
  const attackTick = pairMatch && ['flash', 'action'].includes(pairMatch[1]) ? 180 : 176;
  for (let i = 1; i <= tick; i++) {
    const attack = pair !== null && pairMatch[1] !== 'idle' && i === attackTick;
    round.step({ ...EMPTY_INPUT, d: i < 20, arrowLeft: i < 20, f: attack, shift: attack });
  }
  const state = round.state;
  if (pairMatch?.[1] === 'reverse') {
    for (const player of state.players) player.facingRight = !player.facingRight;
    for (const attack of Object.values(state.combatVisual.attacks)) {
      attack.facingRight = !attack.facingRight;
      if (attack.melee) attack.melee.x = attack.x * 2 + 40 - attack.melee.x - attack.melee.width;
    }
  }
  const now = state.now;
  const phase = Number(/-(\d+)$/.exec(kind)?.[1]);
  let ms = pairMatch?.[1] === 'action' ? actionTicks * 1000 / 60 : 100;
  if (mapId === 'wasteland') {
    ms = Number.isFinite(phase) ? phase : kind.endsWith('2') ? 1560 : 780;
    state.sandstormActive = true;
    state.sandstormDirection = kind.startsWith('right') ? 'right' : 'left';
    if (kind.endsWith('Cross')) {
      Object.assign(state.players[0], { x: state.sandstormDirection === 'right' ? 37 : 714, y: 96 });
      Object.assign(state.players[1], { x: 370, y: 94, isShielding: true });
    }
  }
  if (mapId === 'jungle') {
    ms = kind === 'break' ? 350 : 550;
    state.vineShields = [{ id: 'vine', x: 388, y: 0, width: 48, height: 310,
      createdAt: now - (kind === 'break' ? 3000 : ms), duration: 6000,
      hp: kind === 'break' ? 0 : 4, destroyedAt: kind === 'break' ? now - ms : undefined }];
  }
  if (mapId === 'graveyard') {
    if (kind === 'pulse') ms = 850;
    state.lightningStrikes = [kind === 'pulse' ? 1350 : 700, 1600].map((age, i) => ({ id: 'strike' + i, x: 256 + i * 304,
      targetPlayerId: i + 1, warningStart: now - age, struck: i === 1 }));
    state.soulZones = [{ id: 'ghost', x: 340, y: 348, width: 120, height: 120, createdAt: now - ms, duration: 3000 }];
  }
  if (mapId === 'volcano') ms = Number.isFinite(phase) ? phase : 1910;
  if (kind === 'effects' || kind === 'late' || kind.startsWith('burst-')) {
    if (kind.startsWith('burst-')) ms = phase;
    if (kind === 'late') ms = 300;
    Object.assign(state, compositeEffects(now, ms));
  }
  if (kind === 'charge') {
    Object.assign(state.players[0], { character: CHARACTERS.scientist, isChargingSkill: true, skillChargeStartTime: now - 700 });
    Object.assign(state.players[1], { character: CHARACTERS.gladiator, isShielding: true, buffDuration: 1000 });
    state.clones = [{ ...state.players[1], isClone: true, x: 380, isShielding: false }];
  }
  if (kind === 'flight') {
    Object.assign(state.players[0], { character: CHARACTERS.reaper, isFlying: true, y: 250,
      trailPositions: [{ x: 110, y: 270, timestamp: now - 230 }] });
    Object.assign(state.players[1], { character: CHARACTERS.ninja, isInvisible: true, isDashing: true });
  }
  if (kind === 'hazards' || kind === 'faded') {
    ms = kind === 'hazards' ? 80 : 240;
    const zone = (type, x, y, age = ms) => createHazardZone(type, 1, x, y, 5, 3000, {
      now: now - age, random: () => 0.5,
    });
    state.hazardZones = [
      zone('fire-ring', 48, 72), zone('blizzard', 266, 60),
      zone('bear-trap', 128, 320, kind === 'faded' ? 2100 : 800),
      zone('electric-explosion', 524, 112),
    ];
  }
  if (kind === 'variants') {
    const effects = compositeEffects(now, ms);
    state.projectiles = effects.projectiles.map(projectile => ({
      ...projectile, isMageUltimateEnhanced: true, isSwapMissile: true,
      isNapalm: projectile.type.endsWith('rocket'), chargeLevel: 1, velocityX: -6,
    }));
    Object.assign(state.players[0], { y: 290, poisonArrowsRemaining: 4, isPoisoned: true, isMarked: true,
      isSlowed: true, isSilenced: true, isHacked: true, dodgesRemaining: 2, freezeGauge: 3 });
    Object.assign(state.players[1], { y: 290, mageUltimateDuration: 1500, isUsingUltimate: true, isStunned: true,
      isFrozen: true, isBurning: true, rootDuration: 200, regenDuration: 500, isShielding: true });
  }
  if (kind === 'overlap' || kind === 'edge') {
    const edge = kind === 'edge';
    const left = edge ? 0 : 345;
    Object.assign(state.players[0], { x: left, y: 230, character: CHARACTERS.gladiator,
      isShielding: true, facingRight: !edge, buffDuration: 500 });
    Object.assign(state.players[1], { x: edge ? 750 : 372, y: 222, character: CHARACTERS.scientist,
      facingRight: edge, isChargingSkill: true, skillChargeStartTime: now - 2880 });
    state.clones = [{ ...state.players[0], x: left + 52, y: 218, isClone: true, health: 45, isShielding: false }];
    if (!edge) {
      const effects = compositeEffects(now, ms);
      state.explosionEffects = [{ ...effects.explosionEffects[0], x: 366, y: 194 }];
      state.hazardZones = [{ ...effects.hazardZones[0], lastAttackTarget: { x: 416, y: 124 } },
        { ...effects.hazardZones[1], x: 364, y: 118 }];
    }
  }
  return { mapId, tick, ms, state };
}
