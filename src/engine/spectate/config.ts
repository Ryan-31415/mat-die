import { CHARACTERS, type CharacterType } from '@/types/game';
import { MAPS, type MapId } from '@/types/map';
import { AI_TRAIT_LABELS, createAISettings, parseAISettings, type AISettings, type AITrait } from '@/types/ai';

export const SPEEDS = [0.25, 0.5, 1, 2, 4, 8] as const;
export const ROUND_COUNTS = [1, 3, 5] as const;
export const TIME_LIMITS = [30, 60, 90, 0] as const;
export const STORAGE_KEY = 'mat-die.spectate.v1';
export const validSeed = (n: unknown): n is number => typeof n === 'number' && Number.isInteger(n) && n >= 0 && n <= 0xffffffff;
export function randomSeed(previous?: number) {
  const value = globalThis.crypto?.getRandomValues
    ? globalThis.crypto.getRandomValues(new Uint32Array(1))[0]
    : Math.floor(Math.random() * 2 ** 32);
  return value === previous ? (value + 1) >>> 0 : value;
}
export interface SpectateConfig {
  characters: [CharacterType, CharacterType];
  ai: [AISettings, AISettings];
  map: MapId;
  seed: number;
  maxRounds: number;
  seconds: number;
  speed: number;
  showStats: boolean;
}
function neutral() {
  const ai = createAISettings('hard');
  for (const key of Object.keys(AI_TRAIT_LABELS) as AITrait[]) ai.traits[key] = { automatic: false, value: 1 };
  return ai;
}
export function defaultConfig(): SpectateConfig {
  return { characters: ['gladiator', 'archer'], ai: [neutral(), neutral()], map: 'default', seed: 731,
    maxRounds: 3, seconds: 60, speed: 1, showStats: true };
}
export function parseConfig(value: unknown): SpectateConfig | undefined {
  if (!value || typeof value !== 'object') return;
  const c = value as SpectateConfig;
  if (!Array.isArray(c.characters) || c.characters.length !== 2 ||
      !c.characters.every(id => typeof id === 'string' && Object.prototype.hasOwnProperty.call(CHARACTERS, id)) ||
      typeof c.map !== 'string' || !Object.prototype.hasOwnProperty.call(MAPS, c.map) || !validSeed(c.seed) ||
      !ROUND_COUNTS.some(v => v === c.maxRounds) || !TIME_LIMITS.some(v => v === c.seconds) ||
      !SPEEDS.some(v => v === c.speed) || typeof c.showStats !== 'boolean' ||
      !Array.isArray(c.ai) || c.ai.length !== 2) return;
  const p1 = parseAISettings(c.ai[0]), p2 = parseAISettings(c.ai[1]);
  if (!p1 || !p2) return;
  return { characters: [...c.characters], ai: [p1, p2], map: c.map, seed: c.seed,
    maxRounds: c.maxRounds, seconds: c.seconds, speed: c.speed, showStats: c.showStats };
}
export function loadConfig(): SpectateConfig {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null');
    if (saved?.version === 1) return parseConfig(saved.config) ?? defaultConfig();
  } catch { /* Storage is optional. */ }
  return defaultConfig();
}
export function saveConfig(config: SpectateConfig) {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: 1, config })); }
  catch { /* Storage is optional. */ }
}
