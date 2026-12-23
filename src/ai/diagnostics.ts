import type { Player } from '@/types/game';
import type { Projectile, ProjectileType } from '@/game/projectiles/model';
import { getProjectileCollisionTime } from '@/types/projectile';
import { projectileDelivery, zoneDeliversDamage, type AttackDelivery } from '@/game/rules/attackTaxonomy';

export type CombatEvidence =
  | { type: 'activation'; ownerId: 1 | 2; action: CombatAction; actionId: string; mana: number; clone?: boolean }
  | { type: 'health'; target: 1 | 2; targetClone?: boolean; ownerId: DamageSource['ownerId']; kind: DamageKind;
      action?: CombatAction; actionId?: string; entityId?: string; damage: number; healing: number; clone?: boolean };
const evidenceSinks = new WeakMap<CombatDiagnostics, (event: CombatEvidence) => void>();

export function observeCombatEvidence(metrics: CombatDiagnostics, sink: (event: CombatEvidence) => void) {
  evidenceSinks.set(metrics, sink);
}

export type CombatAction = 'attack' | 'skill' | 'ultimate' | 'defense';
export type DamageKind = 'direct' | 'zone' | 'burn' | 'poison' | 'environment' | 'self';
export type DamageOrigin = 'opponent' | 'self' | 'environment' | 'unattributed';
export interface DamageSource { kind: DamageKind; ownerId: 1 | 2 | null; entityId?: string; action?: CombatAction; actionId?: string; isClone?: boolean }
export interface ActionMetrics {
  uses: number; mana: number; damage: number; healing: number; blocked: number;
  emitted: number; hits: number; selfDamage: number; cloneDamage: number;
  /** Pre-mitigation damage attributed to this action (frozen bonus included, reduction not yet applied). */
  rawDamage: number;
}
/** Decomposition returned by applyDamageRaw; evaluation-only fields, absent during ordinary gameplay accounting. */
export interface DamageApplicationResult {
  dealt: number;
  /** Input damage after the frozen vulnerability multiplier but before damage reduction. */
  rawDamage: number;
  baseDamage: number;
  /** The whole hit was prevented by an invulnerability window or an active evasion. */
  blocked: 'invulnerable' | 'evading' | null;
  /** A limited dodge charge consumed the hit. */
  dodged: boolean;
  /** The hit benefited from the frozen vulnerability bonus. */
  frozen: boolean;
}
export interface MeleeGeometryMetrics {
  emitted: number; completed: number; contacts: number; misses: number;
  deflections: number; deflectionOnly: number;
}
/** Terminal classification of one emitted attack entity. */
export type AttackOutcome = 'hit' | 'miss_simple' | 'miss_natural_dodge' | 'dodged_active' | 'dodged_passive'
  | 'invulnerable' | 'blocked_shield' | 'reflected_shield' | 'reflected_katana' | 'censored';
export const ATTACK_OUTCOMES: readonly AttackOutcome[] = ['hit', 'miss_simple', 'miss_natural_dodge', 'dodged_active',
  'dodged_passive', 'invulnerable', 'blocked_shield', 'reflected_shield', 'reflected_katana', 'censored'];
const emptyOutcomes = (): Record<AttackOutcome, number> => ({
  hit: 0, miss_simple: 0, miss_natural_dodge: 0, dodged_active: 0, dodged_passive: 0,
  invulnerable: 0, blocked_shield: 0, reflected_shield: 0, reflected_katana: 0, censored: 0,
});
/** Per-delivery rollup of emitted attack entities and their terminal outcomes. */
export interface DeliveryMetrics {
  emitted: number; finished: number;
  /** Contacts that resolved as damage, a block or a dodge event. */
  contacts: number;
  hits: number; rawDamage: number; dealtDamage: number;
  outcomes: Record<AttackOutcome, number>;
}
const emptyDelivery = (): DeliveryMetrics => ({
  emitted: 0, finished: 0, contacts: 0, hits: 0, rawDamage: 0, dealtDamage: 0, outcomes: emptyOutcomes(),
});
const emptyDeliveries = (): Record<AttackDelivery, DeliveryMetrics> => ({
  melee: emptyDelivery(), single: emptyDelivery(), shotgun: emptyDelivery(),
  piercing: emptyDelivery(), sustained: emptyDelivery(), control: emptyDelivery(),
});
const copyDeliveries = (deliveries: Record<AttackDelivery, DeliveryMetrics>): Record<AttackDelivery, DeliveryMetrics> => ({
  melee: { ...deliveries.melee, outcomes: { ...deliveries.melee.outcomes } },
  single: { ...deliveries.single, outcomes: { ...deliveries.single.outcomes } },
  shotgun: { ...deliveries.shotgun, outcomes: { ...deliveries.shotgun.outcomes } },
  piercing: { ...deliveries.piercing, outcomes: { ...deliveries.piercing.outcomes } },
  sustained: { ...deliveries.sustained, outcomes: { ...deliveries.sustained.outcomes } },
  control: { ...deliveries.control, outcomes: { ...deliveries.control.outcomes } },
});
/** Mutable per-entity ledger entry; finalized into DeliveryMetrics when the entity resolves. */
export interface PendingAttack {
  ownerId: 1 | 2; isClone: boolean; delivery: AttackDelivery; action: CombatAction;
  contacts: number; rawDamage: number; dealtDamage: number;
  blockedShield: boolean; reflectedShield: boolean; reflectedKatana: boolean;
  evaded: boolean; invulnerable: boolean; dodgeCharge: boolean;
  /** The attack applied a status effect or spawned its persistent zone. */
  payloadDelivered: boolean;
  /** The attack passed close to the opposing fighter without contact. */
  nearMiss: boolean;
}
const emptyPendingAttack = (ownerId: 1 | 2, isClone: boolean, delivery: AttackDelivery, action: CombatAction): PendingAttack => ({
  ownerId, isClone, delivery, action, contacts: 0, rawDamage: 0, dealtDamage: 0,
  blockedShield: false, reflectedShield: false, reflectedKatana: false,
  evaded: false, invulnerable: false, dodgeCharge: false, payloadDelivered: false, nearMiss: false,
});
const copyPendingAttacks = (pending: Record<string, PendingAttack>): Record<string, PendingAttack> =>
  Object.fromEntries(Object.entries(pending).map(([id, entry]) => [id, { ...entry }]));
const copyCounterRecord = (record: Record<string, number>): Record<string, number> => ({ ...record });
const emptyAction = (): ActionMetrics => ({ uses: 0, mana: 0, damage: 0, healing: 0, blocked: 0,
  emitted: 0, hits: 0, selfDamage: 0, cloneDamage: 0, rawDamage: 0 });
const emptyActions = (): Record<CombatAction, ActionMetrics> => ({
  attack: emptyAction(), skill: emptyAction(), ultimate: emptyAction(), defense: emptyAction(),
});
const copyActions = (actions: Record<CombatAction, ActionMetrics>): Record<CombatAction, ActionMetrics> => ({
  attack: { ...actions.attack }, skill: { ...actions.skill }, ultimate: { ...actions.ultimate }, defense: { ...actions.defense },
});
/** Opt-in local evaluation counters; absent during ordinary gameplay. */
export interface CombatDiagnostics {
  attempts: [number, number];
  hits: [number, number];
  directDamage: [number, number];
  environmentDamage: [number, number];
  seenIds: string[];
  hitIds: string[];
  ticks: number;
  effectiveDamage: [number, number];
  receivedDamage: [number, number];
  healing: [number, number];
  cloneDamage: [number, number];
  damageByKind: Record<DamageKind, [number, number]>;
  /** Actual main-player HP loss, classified by ownership rather than delivery mechanism. */
  damageByOrigin: Record<DamageOrigin, [number, number]>;
  actions: [Record<CombatAction, ActionMetrics>, Record<CombatAction, ActionMetrics>];
  cloneActions: [Record<CombatAction, ActionMetrics>, Record<CombatAction, ActionMetrics>];
  entityActions: Record<string, CombatAction>;
  entityActionIds: Record<string, string>;
  entityClones: Record<string, boolean>;
  activeActionIds: Record<string, string>;
  actionHitIds: string[];
  blockedIds: string[];
  dotSources: Record<string, DamageSource>;
  poisonOwners: Record<string, 1 | 2>;
  meleeGeometry: [MeleeGeometryMetrics, MeleeGeometryMetrics];
  pendingMelee: Record<string, { ownerId: 1 | 2; contacted: boolean; deflected: boolean }>;
  /** Emitted-attack outcome ledger by delivery class. */
  attackDeliveries: [Record<AttackDelivery, DeliveryMetrics>, Record<AttackDelivery, DeliveryMetrics>];
  pendingAttacks: Record<string, PendingAttack>;
  /** Owner-side uptime of special ability states in milliseconds. */
  abilityTicks: [Record<string, number>, Record<string, number>];
  /** Victim-side uptime of status effects in milliseconds. */
  statusTicks: [Record<string, number>, Record<string, number>];
  /** Victim-side false-to-true status transitions. */
  statusApplications: [Record<string, number>, Record<string, number>];
  /** Damage dealt to the opponent while a buff-type ultimate was active. */
  buffDamageDealt: [number, number];
  /** Milliseconds during which at least one owned clone was alive. */
  cloneTicks: [number, number];
  /** Target-side damage avoided through damage reduction. */
  damageMitigated: [number, number];
  /** Target-side extra damage taken from the frozen vulnerability bonus. */
  frozenBonusDamage: [number, number];
}
export const createCombatDiagnostics = (): CombatDiagnostics => ({
  attempts: [0, 0], hits: [0, 0], directDamage: [0, 0], environmentDamage: [0, 0], seenIds: [], hitIds: [], ticks: 0,
  effectiveDamage: [0, 0], receivedDamage: [0, 0], healing: [0, 0], cloneDamage: [0, 0],
  damageByKind: { direct: [0, 0], zone: [0, 0], burn: [0, 0], poison: [0, 0], environment: [0, 0], self: [0, 0] },
  damageByOrigin: { opponent: [0, 0], self: [0, 0], environment: [0, 0], unattributed: [0, 0] },
  actions: [emptyActions(), emptyActions()], cloneActions: [emptyActions(), emptyActions()],
  entityActions: {}, entityActionIds: {}, entityClones: {}, activeActionIds: {}, actionHitIds: [], blockedIds: [], dotSources: {}, poisonOwners: {},
  meleeGeometry: [{ emitted: 0, completed: 0, contacts: 0, misses: 0, deflections: 0, deflectionOnly: 0 },
    { emitted: 0, completed: 0, contacts: 0, misses: 0, deflections: 0, deflectionOnly: 0 }], pendingMelee: {},
  attackDeliveries: [emptyDeliveries(), emptyDeliveries()], pendingAttacks: {},
  abilityTicks: [{}, {}], statusTicks: [{}, {}], statusApplications: [{}, {}],
  buffDamageDealt: [0, 0], cloneTicks: [0, 0], damageMitigated: [0, 0], frozenBonusDamage: [0, 0],
});
export function nextCombatDiagnostics(previous?: CombatDiagnostics, advanceTick = true): CombatDiagnostics | undefined {
  return previous && { ...previous, attempts: [...previous.attempts], hits: [...previous.hits],
    directDamage: [...previous.directDamage], environmentDamage: [...previous.environmentDamage], hitIds: [...previous.hitIds], ticks: previous.ticks + (advanceTick ? 1 : 0),
    effectiveDamage: [...previous.effectiveDamage], receivedDamage: [...previous.receivedDamage], healing: [...previous.healing], cloneDamage: [...previous.cloneDamage],
    damageByKind: { direct: [...previous.damageByKind.direct], zone: [...previous.damageByKind.zone], burn: [...previous.damageByKind.burn],
      poison: [...previous.damageByKind.poison], environment: [...previous.damageByKind.environment], self: [...previous.damageByKind.self] },
    damageByOrigin: { opponent: [...previous.damageByOrigin.opponent], self: [...previous.damageByOrigin.self],
      environment: [...previous.damageByOrigin.environment], unattributed: [...previous.damageByOrigin.unattributed] },
    actions: [copyActions(previous.actions[0]), copyActions(previous.actions[1])],
    cloneActions: [copyActions(previous.cloneActions[0]), copyActions(previous.cloneActions[1])],
    entityActions: { ...previous.entityActions }, entityActionIds: { ...previous.entityActionIds }, entityClones: { ...previous.entityClones },
    activeActionIds: { ...previous.activeActionIds }, actionHitIds: [...previous.actionHitIds], blockedIds: [...previous.blockedIds], dotSources: { ...previous.dotSources },
    poisonOwners: { ...previous.poisonOwners }, meleeGeometry: [{ ...previous.meleeGeometry[0] }, { ...previous.meleeGeometry[1] }],
    pendingMelee: Object.fromEntries(Object.entries(previous.pendingMelee).map(([id, trial]) => [id, { ...trial }])),
    attackDeliveries: [copyDeliveries(previous.attackDeliveries[0]), copyDeliveries(previous.attackDeliveries[1])],
    pendingAttacks: copyPendingAttacks(previous.pendingAttacks),
    abilityTicks: [copyCounterRecord(previous.abilityTicks[0]), copyCounterRecord(previous.abilityTicks[1])],
    statusTicks: [copyCounterRecord(previous.statusTicks[0]), copyCounterRecord(previous.statusTicks[1])],
    statusApplications: [copyCounterRecord(previous.statusApplications[0]), copyCounterRecord(previous.statusApplications[1])],
    buffDamageDealt: [...previous.buffDamageDealt], cloneTicks: [...previous.cloneTicks],
    damageMitigated: [...previous.damageMitigated], frozenBonusDamage: [...previous.frozenBonusDamage] };
}

export function recordMeleeCreation(metrics: CombatDiagnostics | undefined, entity: { id: string; ownerId: 1 | 2 }) {
  if (!metrics || metrics.pendingMelee[entity.id]) return;
  metrics.meleeGeometry[entity.ownerId - 1].emitted++;
  metrics.pendingMelee[entity.id] = { ownerId: entity.ownerId, contacted: false, deflected: false };
}
/** Geometric contact is distinct from HP damage: invulnerability and shields do not make a miss. */
export function recordMeleeContact(metrics: CombatDiagnostics | undefined, id: string, contacted: boolean,
  reason?: 'evaded' | 'invulnerable') {
  const trial = metrics?.pendingMelee[id];
  if (trial && contacted) trial.contacted = true;
  const entry = metrics?.pendingAttacks[id];
  if (!entry || !contacted) return;
  entry.contacts++;
  if (reason === 'evaded') entry.evaded = true;
  else if (reason === 'invulnerable') entry.invulnerable = true;
}
export function recordMeleeDeflection(metrics: CombatDiagnostics | undefined, id: string) {
  const trial = metrics?.pendingMelee[id];
  if (trial) trial.deflected = true;
}
/** A still-active swing at round end is censored, not silently counted as a miss. */
export function finishMeleeTrials(metrics: CombatDiagnostics | undefined, activeIds: string[]) {
  if (!metrics) return;
  const active = new Set(activeIds);
  for (const [id, trial] of Object.entries(metrics.pendingMelee)) {
    if (active.has(id)) continue;
    const metric = metrics.meleeGeometry[trial.ownerId - 1];
    metric.completed++;
    if (trial.contacted) metric.contacts++; else metric.misses++;
    if (trial.deflected) {
      metric.deflections++;
      if (!trial.contacted) metric.deflectionOnly++;
    }
    delete metrics.pendingMelee[id];
  }
}

/** Register an emitted attack entity in the outcome ledger and count its delivery. */
export function recordAttackEmission(metrics: CombatDiagnostics | undefined,
  entity: { id: string; ownerId: 1 | 2; type?: ProjectileType | string; damage?: number; createsFirePool?: boolean; isNapalm?: boolean; isPoisonous?: boolean },
  kind: 'projectile' | 'hazard' | 'melee', action: CombatAction, isClone = false) {
  if (!metrics) return;
  let delivery: AttackDelivery;
  if (kind === 'melee') delivery = 'melee';
  else if (kind === 'hazard') {
    if (!zoneDeliversDamage(entity.type ?? '', entity.damage ?? 0)) return;
    delivery = 'sustained';
  } else delivery = projectileDelivery(entity as Projectile).delivery;
  metrics.pendingAttacks[entity.id] = emptyPendingAttack(entity.ownerId, isClone, delivery, action);
  metrics.attackDeliveries[entity.ownerId - 1][delivery].emitted++;
}

/** Record a per-tick swept pass near (or through) the opposing fighter without damage. */
export function recordProjectileProximity(metrics: CombatDiagnostics | undefined,
  projectile: { id: string; x: number; y: number; width: number; height: number },
  previousPosition: { x: number; y: number },
  target: { x: number; y: number; width: number; height: number },
  evading: boolean, invulnerable: boolean) {
  const entry = metrics?.pendingAttacks[projectile.id];
  if (!entry) return;
  const swept = getProjectileCollisionTime(projectile, previousPosition, target);
  if (swept !== null) {
    if (invulnerable) entry.invulnerable = true;
    else if (evading) entry.evaded = true;
    return;
  }
  const gapX = Math.max(0, target.x - (projectile.x + projectile.width), projectile.x - (target.x + target.width));
  const gapY = Math.max(0, target.y - (projectile.y + projectile.height), projectile.y - (target.y + target.height));
  // Half a fighter of slack separates a whiff from a natural dodge.
  if (Math.max(gapX, gapY) <= 24) entry.nearMiss = true;
}

/** The attack delivered its area payload (impact zone) or a status effect. */
export function markAttackPayload(metrics: CombatDiagnostics | undefined, entityId: string) {
  const entry = metrics?.pendingAttacks[entityId];
  if (entry) entry.payloadDelivered = true;
}

export function markAttackStatus(metrics: CombatDiagnostics | undefined, entityId: string) {
  const entry = metrics?.pendingAttacks[entityId];
  if (entry) { entry.payloadDelivered = true; entry.contacts++; }
}

/** A shield deflected the projectile and took ownership of it. */
export function recordShieldReflect(metrics: CombatDiagnostics | undefined, projectileId: string) {
  const entry = metrics?.pendingAttacks[projectileId];
  if (entry) entry.reflectedShield = true;
}

/** A melee weapon (katana) deflected the projectile. */
export function recordKatanaDeflect(metrics: CombatDiagnostics | undefined, projectileId: string) {
  const entry = metrics?.pendingAttacks[projectileId];
  if (entry) entry.reflectedKatana = true;
}

function classifyPendingAttack(entry: PendingAttack): AttackOutcome {
  if (entry.reflectedKatana) return 'reflected_katana';
  if (entry.reflectedShield) return 'reflected_shield';
  if (entry.blockedShield) return 'blocked_shield';
  if (entry.dealtDamage > 0 || entry.payloadDelivered) return 'hit';
  if (entry.dodgeCharge) return 'dodged_passive';
  if (entry.invulnerable) return 'invulnerable';
  if (entry.evaded) return 'dodged_active';
  if (entry.nearMiss) return 'miss_natural_dodge';
  return 'miss_simple';
}

/** Finalize one emitted attack entity into its delivery rollup. */
export function finishAttack(metrics: CombatDiagnostics | undefined, entityId: string, censored = false) {
  if (!metrics) return;
  const entry = metrics.pendingAttacks[entityId];
  if (!entry) return;
  delete metrics.pendingAttacks[entityId];
  const metric = metrics.attackDeliveries[entry.ownerId - 1][entry.delivery];
  metric.finished++;
  metric.contacts += entry.contacts;
  metric.rawDamage += entry.rawDamage;
  metric.dealtDamage += entry.dealtDamage;
  if (entry.dealtDamage > 0) metric.hits++;
  metric.outcomes[censored ? 'censored' : classifyPendingAttack(entry)]++;
}

/** At round end every unresolved attack is finalized; entities still in flight are censored. */
export function finishAllAttacks(metrics: CombatDiagnostics | undefined, activeIds: readonly string[]) {
  if (!metrics) return;
  const active = new Set(activeIds);
  for (const id of Object.keys(metrics.pendingAttacks)) finishAttack(metrics, id, active.has(id));
}

/** Buff states whose active damage counts as ultimate contribution. */
const BUFF_DAMAGE_FLAGS = ['buff', 'invisible', 'invulnerable', 'mageUltimate', 'napalm'] as const;

function tickIf(record: Record<string, number>, key: string, deltaMs: number) {
  record[key] = (record[key] ?? 0) + deltaMs;
}

/** Per-tick ability and status bookkeeping: uptime, transitions and buff contribution. */
export function recordAbilityTicks(metrics: CombatDiagnostics | undefined,
  previous: readonly [Player, Player], players: readonly [Player, Player], cloneCount: readonly [boolean, boolean],
  deltaTime: number, damageDealtThisTick: readonly [number, number]) {
  if (!metrics) return;
  for (const side of [1, 2] as const) {
    const index = side - 1;
    const player = players[index];
    const before = previous[index];
    const ability = metrics.abilityTicks[index], status = metrics.statusTicks[index];
    if (player.buffDuration > 0) tickIf(ability, 'buff', deltaTime);
    if (player.invisibleDuration > 0) tickIf(ability, 'invisible', deltaTime);
    if (player.invulnerableDuration > 0) tickIf(ability, 'invulnerable', deltaTime);
    if (player.mageUltimateDuration > 0) tickIf(ability, 'mageUltimate', deltaTime);
    if ((player.napalmDuration ?? 0) > 0) tickIf(ability, 'napalm', deltaTime);
    if ((player.hunterFocusedDuration ?? 0) > 0) tickIf(ability, 'hunterFocused', deltaTime);
    if (player.isShielding) tickIf(ability, 'shielding', deltaTime);
    if (player.isChargingSkill) tickIf(ability, 'charging', deltaTime);
    if (player.isBurning) tickIf(status, 'burning', deltaTime);
    if (player.isPoisoned) tickIf(status, 'poisoned', deltaTime);
    if (player.isSlowed) tickIf(status, 'slowed', deltaTime);
    if (player.isStunned) tickIf(status, 'stunned', deltaTime);
    if (player.isFrozen) tickIf(status, 'frozen', deltaTime);
    if (player.isMarked) tickIf(status, 'marked', deltaTime);
    if (player.isHacked) tickIf(status, 'hacked', deltaTime);
    if (player.isSilenced) tickIf(status, 'silenced', deltaTime);
    const application = metrics.statusApplications[index];
    if (player.isBurning && !before.isBurning) application.burning = (application.burning ?? 0) + 1;
    if (player.isPoisoned && !before.isPoisoned) application.poisoned = (application.poisoned ?? 0) + 1;
    if (player.isSlowed && !before.isSlowed) application.slowed = (application.slowed ?? 0) + 1;
    if (player.isStunned && !before.isStunned) application.stunned = (application.stunned ?? 0) + 1;
    if (player.isFrozen && !before.isFrozen) application.frozen = (application.frozen ?? 0) + 1;
    if (player.isMarked && !before.isMarked) application.marked = (application.marked ?? 0) + 1;
    if (player.isHacked && !before.isHacked) application.hacked = (application.hacked ?? 0) + 1;
    if (player.isSilenced && !before.isSilenced) application.silenced = (application.silenced ?? 0) + 1;
    const buffed = BUFF_DAMAGE_FLAGS.some(flag => {
      if (flag === 'buff') return player.buffDuration > 0;
      if (flag === 'invisible') return player.invisibleDuration > 0;
      if (flag === 'invulnerable') return player.invulnerableDuration > 0;
      if (flag === 'mageUltimate') return player.mageUltimateDuration > 0;
      return (player.napalmDuration ?? 0) > 0;
    });
    if (buffed) metrics.buffDamageDealt[index] += Math.max(0, damageDealtThisTick[index]);
    if (cloneCount[index]) metrics.cloneTicks[index] += deltaTime;
  }
}

export const diagnosticPlayerKey = (player: Player) => player.isClone ? player.aiControllerId ?? `clone:${player.id}:${player.createdAt}` : `player:${player.id}`;
export function recordAction(metrics: CombatDiagnostics | undefined, ownerId: 1 | 2, action: CombatAction, mana = 0, isClone = false) {
  if (!metrics) return;
  const actions = isClone ? metrics.cloneActions : metrics.actions;
  actions[ownerId - 1][action].uses++;
  actions[ownerId - 1][action].mana += mana;
}
export function recordActivation(metrics: CombatDiagnostics, ownerId: 1 | 2, action: CombatAction, actionId: string, mana: number, clone?: boolean) {
  evidenceSinks.get(metrics)?.({ type: 'activation', ownerId, action, actionId, mana, clone });
}

export function recordEntityAction(metrics: CombatDiagnostics | undefined, entity: { id: string; ownerId: 1 | 2 },
  action: CombatAction, actionId: string, isClone = false) {
  if (!metrics) return;
  metrics.entityActions[entity.id] = action;
  metrics.entityActionIds[entity.id] = actionId;
  metrics.entityClones[entity.id] = isClone;
  (isClone ? metrics.cloneActions : metrics.actions)[entity.ownerId - 1][action].emitted++;
}
export function entityDamageSource(metrics: CombatDiagnostics | undefined, entity: { id: string; ownerId: 1 | 2 }, kind: DamageKind): DamageSource {
  return { kind, ownerId: entity.ownerId, entityId: entity.id,
    action: metrics?.entityActions[entity.id], actionId: metrics?.entityActionIds[entity.id], isClone: metrics?.entityClones[entity.id] };
}
/** Count a persistent melee threat once, rather than once per shielded tick. */
export function recordBlocked(metrics: CombatDiagnostics | undefined, defender: Pick<Player, 'id' | 'isClone'>,
  damage: number, action: CombatAction = 'defense', entityId?: string) {
  if (!metrics) return;
  if (entityId && metrics.pendingAttacks[entityId]) metrics.pendingAttacks[entityId].blockedShield = true;
  if (entityId) {
    const key = defender.id + ':' + !!defender.isClone + ':' + action + ':' + entityId;
    if (metrics.blockedIds.includes(key)) return;
    metrics.blockedIds.push(key);
  }
  (defender.isClone ? metrics.cloneActions : metrics.actions)[defender.id - 1][action].blocked += damage;
}
export function recordHealthChange(metrics: CombatDiagnostics | undefined, target: Player, before: number, after: number,
  source: DamageSource, result?: DamageApplicationResult) {
  if (!metrics) return;
  if (before !== after) {
    const damage = Math.max(0, before - after), healing = Math.max(0, after - before);
    const action = source.action ?? (source.entityId ? metrics.entityActions[source.entityId] : undefined);
    const actionId = source.actionId ?? (source.entityId ? metrics.entityActionIds[source.entityId] : undefined);
    const isClone = source.isClone ?? (source.entityId ? metrics.entityClones[source.entityId] : false);
    evidenceSinks.get(metrics)?.({ type: 'health', target: target.id, targetClone: target.isClone,
      ownerId: source.ownerId, kind: source.kind, action, actionId, entityId: source.entityId, damage, healing, clone: isClone });
    if (target.isClone) metrics.cloneDamage[target.id - 1] += damage;
    else {
      metrics.receivedDamage[target.id - 1] += damage;
      metrics.healing[target.id - 1] += healing;
      metrics.damageByKind[source.kind][target.id - 1] += damage;
      // Ownerless burn is the lava burn in the current engine. Unknown sources
      // (e.g. poison without ownership metadata) must not become environment damage.
      const origin: DamageOrigin = source.kind === 'environment' || (source.kind === 'burn' && source.ownerId === null)
        ? 'environment' : source.ownerId === null ? 'unattributed' : source.ownerId === target.id ? 'self' : 'opponent';
      metrics.damageByOrigin[origin][target.id - 1] += damage;
    }
    if (source.ownerId !== null) {
      if (source.ownerId !== target.id && !target.isClone) metrics.effectiveDamage[source.ownerId - 1] += damage;
      if (action) {
        const metric = (isClone ? metrics.cloneActions : metrics.actions)[source.ownerId - 1][action];
        if (result && damage > 0 && result.dealt > 0) metric.rawDamage += result.rawDamage * (damage / result.dealt);
        if (source.ownerId === target.id) metric.selfDamage += damage;
        else if (target.isClone) metric.cloneDamage += damage;
        else metric.damage += damage;
        metric.healing += healing;
        if (damage > 0 && source.ownerId !== target.id && !target.isClone && actionId && !metrics.actionHitIds.includes(actionId)) {
          metric.hits++;
          metrics.actionHitIds.push(actionId);
        }
      }
    }
  }
  if (result && source.ownerId !== null && !target.isClone) {
    const damage = Math.max(0, before - after);
    if (damage > 0) {
      metrics.damageMitigated[target.id - 1] += Math.max(0, result.rawDamage - result.dealt);
      metrics.frozenBonusDamage[target.id - 1] += Math.max(0, result.rawDamage - result.baseDamage);
    }
    const entry = source.entityId ? metrics.pendingAttacks[source.entityId] : undefined;
    if (entry && entry.ownerId === source.ownerId && (damage > 0 || result.blocked || result.dodged)) {
      entry.dealtDamage += damage;
      entry.rawDamage += result.dealt > 0 && damage > 0 ? result.rawDamage * (damage / result.dealt) : 0;
      entry.contacts++;
      if (result.blocked === 'invulnerable') entry.invulnerable = true;
      else if (result.blocked === 'evading') entry.evaded = true;
      if (result.dodged) entry.dodgeCharge = true;
    }
  }
}
export function recordHit(metrics: CombatDiagnostics | undefined, id: string, ownerId: 1 | 2, damage: number) {
  if (!metrics || damage <= 0) return;
  metrics.directDamage[ownerId - 1] += damage;
  const key = `${ownerId}:${id}`;
  if (!metrics.hitIds.includes(key)) { metrics.hits[ownerId - 1]++; metrics.hitIds.push(key); }
}
