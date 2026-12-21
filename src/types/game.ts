import { createAISettings,type AISettings } from './ai';
// Game Types and Interfaces

export type GameScreen = 'menu' | 'character-select' | 'ai-settings' | 'map-select' | 'game' | 'result';

export type CharacterType = 'gladiator' | 'archer' | 'mage' | 'ninja' | 'scientist' | 'hunter' | 'reaper' | 'ice-mage' | 'hacker' | 'rocketeer';

export type GameMode = 'single' | 'multi';

export interface CharacterAbility {
  name: string;
  description: string;
  manaCost: number; // percentage (0-100)
  cooldown: number; // milliseconds
}

export interface Character {
  id: CharacterType;
  name: string;
  nameKo: string;
  color: string;
  colorClass: string;
  maxHealth: number;
  maxMana: number;
  manaRegen: number; // mana per second (percentage)
  speed: number;
  attackDamage: number;
  attackRange: number;
  attackCooldown: number;
  attackDescription: string;
  skill: CharacterAbility;
  ultimate: CharacterAbility;
  passive?: string;
}

export interface Player {
  id: 1 | 2;
  character: Character | null;
  x: number;
  y: number;
  health: number;
  maxHealth: number;
  mana: number;
  maxMana: number;
  skillCooldownRemaining: number;
  attackCooldownRemaining: number;
  isAttacking: boolean;
  isUsingSkill: boolean;
  isUsingUltimate: boolean;
  facingRight: boolean;
  velocityX: number;
  velocityY: number;
  knockbackVelocityX: number;
  knockbackVelocityY: number;
  // Physics
  isGrounded: boolean;
  lastGroundedTime: number;
  isJumping: boolean;
  canDoubleJump: boolean;
  // Status effects
  isShielding: boolean;
  isPoisoned: boolean;
  poisonDuration: number;
  isSlowed: boolean;
  slowDuration: number;
  slowAmount: number;
  isStunned: boolean;
  stunDuration: number;
  isDashing: boolean;
  isInvisible: boolean;
  invisibleDuration: number;
  dodgesRemaining: number;
  damageBoost: number;
  speedBoost: number;
  damageReduction: number;
  buffDuration: number;
  // Hunter specific
  rootDuration: number;
  healthRegen: number;
  regenDuration: number;
  poisonArrowsRemaining: number;
  isInvulnerable: boolean;
  invulnerableDuration: number;
  isFlying: boolean;
  lastUltTick?: number;
  trailPositions?: Array<{ x: number; y: number; timestamp: number }>;
  // Archer specific
  archerBurstRemaining?: number;
  archerBurstCooldown?: number;
  // Ice Mage specific
  freezeGauge: number;
  isFrozen: boolean;
  frozenDuration: number;
  lastHitByIceMage: number;
  lastFreezeGaugeDecay: number;
  // Mage specific
  isBurning: boolean;
  burnDuration: number;
  burnDamagePerTick: number;
  burnIsNapalm?: boolean;
  burnOwner: 1 | 2 | null;
  lastBurnTick: number;
  mageUltimateDuration: number;
  napalmDuration: number;
  isClone: boolean;
  aiControllerId?: string;
  createdAt: number;
  // Scientist specific
  skillChargeStartTime?: number;
  isChargingSkill?: boolean;
  // Hunter specific
  isMarked?: boolean;
  markDuration?: number;
  markOwnerId?: 1 | 2;
  hunterFocusedDuration?: number;
  isEvading: boolean;
  evadeDuration: number;
  // Hacker specific
  isSilenced: boolean;
  silenceDuration: number;
  isHacked: boolean; // System Override effect (control inversion, damage reduction)
  hackedDuration: number;
}

export interface GameState {
  screen: GameScreen;
  players: [Player, Player];
  currentRound: number;
  maxRounds: number;
  roundTimeLimit: number;
  roundTimeRemaining: number;
  scores: [number, number];
  isPaused: boolean;
  isRoundActive: boolean;
  winner: 1 | 2 | null;
  soundEnabled: boolean;
}

export interface GameSettings {
  maxRounds: 1 | 3 | 5;
  roundTimeLimit: number;
  soundEnabled: boolean;
  gameMode: GameMode;
  ai: AISettings;
}

export { CHARACTERS } from '@/game/characters/catalog';

export { ARENA, PLAYER_SIZE } from '@/game/arena';

// Default game settings
export const DEFAULT_SETTINGS: GameSettings = {
  ai: createAISettings(),
  maxRounds: 3,
  roundTimeLimit: 60,
  soundEnabled: true,
  gameMode: 'multi',
};

export { createInitialPlayer } from '@/game/createPlayer';
