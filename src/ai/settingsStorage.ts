import { z } from 'zod';
import {
AI_PRESET_IDS,
AI_PRESETS,
AI_ATTACK_MODES,
AI_HIDDEN_MODES,
AI_INTERNAL_MODES,
AI_ESTIMATION_LABELS,
cloneAIParameters,
createAISettings,
selectAIPreset,
type AIEstimationKey,
type AISettings,
} from './settings';

const percent = z.number().finite().min(0).max(100);
const milliseconds = z.number().finite().min(0).max(1000);
const trait = z.object({ automatic: z.boolean(), value: z.number().finite().min(0).max(2) });
const legacySettings = z.object({
  version: z.literal(1),
  settings: z.object({
    difficulty: z.enum(['easy', 'medium', 'hard', 'expert', 'perfect', 'custom']), lastPreset: z.enum(AI_PRESET_IDS),
    parameters: z.object({
      reactionMin: milliseconds, reactionMax: milliseconds, precisionMin: percent, precisionMax: percent,
      noise: percent, character: percent, prediction: percent, learning: percent, observationInterval: milliseconds,
      controlAdaptation: percent.optional(),
      internal: z.enum(['none', 'estimated', 'exact']), hidden: z.enum(['temporary', 'remembered', 'all']),
      information: z.object({ resources: z.boolean(), cooldowns: z.boolean(), statuses: z.boolean(), projectiles: z.boolean(), hazards: z.boolean(), environment: z.boolean() }),
    }).refine(p => p.reactionMin <= p.reactionMax && p.precisionMin <= p.precisionMax),
    traits: z.object({ aggression: trait, skill: trait, ultimate: trait, defense: trait, spacing: trait, recovery: trait }),
  }),
});

const estimationSchema = (max: number) => z.object({ mode: z.enum(AI_INTERNAL_MODES), errorPercent: percent, rounding: z.number().finite().min(0).max(max) });
const forecastSchema = z.object({ horizonMs: z.number().finite().min(0).max(2000), positionError: z.number().finite().min(0).max(500), timingErrorMs: milliseconds });
const inputSchema = z.object({ useCommonPrecision: z.boolean(), useCommonDelay: z.boolean().default(false), precisionMin: percent, precisionMax: percent, delayMaxMs: milliseconds }).refine(p => p.precisionMin <= p.precisionMax);
const longTime = z.number().finite().min(1000).max(30000);
const storedSettings = z.object({
  version: z.literal(2),
  settings: legacySettings.shape.settings.extend({
    futureTactics: z.boolean().optional(),
    parameters: z.object({
      reactionMin: milliseconds, reactionMax: milliseconds, precisionMin: percent, precisionMax: percent,
      inputDelayMaxMs: milliseconds.default(0),
      noise: percent, character: percent, prediction: percent, learning: percent, observationInterval: milliseconds, controlAdaptation: percent,
      hidden: z.enum(AI_HIDDEN_MODES), hiddenMemoryMs: z.number().finite().min(0).max(30000), hiddenAttacks: z.enum(AI_ATTACK_MODES),
      estimation: z.object({ movement: estimationSchema(2000), cooldowns: estimationSchema(30000), durations: estimationSchema(30000), effects: estimationSchema(100), properties: estimationSchema(100) }),
      forecasts: z.object({ opponent: forecastSchema, projectiles: forecastSchema, environment: forecastSchema }),
      inputs: z.object({ movement: inputSchema, jump: inputSchema, attack: inputSchema, skill: inputSchema, ultimate: inputSchema }),
      learningOptions: z.object({ memoryMs: longTime, sampleIntervalMs: z.number().finite().min(50).max(1000), halfLifeMs: longTime }),
      information: z.object({
        health: z.boolean(), mana: z.boolean(), attackCooldowns: z.boolean(), skillCooldowns: z.boolean(), statuses: z.boolean(), statusTimers: z.boolean(),
        projectiles: z.boolean(), meleeHitboxes: z.boolean(), hazards: z.boolean(), wind: z.boolean(), lightning: z.boolean(), recoveryZones: z.boolean(), vines: z.boolean(),
      }),
    }).refine(p => p.reactionMin <= p.reactionMax && p.precisionMin <= p.precisionMax),
  }),
});
/** Validate embedded AI settings without reading or writing the normal-game storage. */
export function parseAISettings(value: unknown): AISettings | undefined {
  const parsed = storedSettings.safeParse({ version: 2, settings: value });
  if (!parsed.success) return undefined;
  const settings = Object.assign(createAISettings(parsed.data.settings.lastPreset), parsed.data.settings);
  return settings.difficulty === 'custom' ? settings : selectAIPreset(settings, settings.difficulty);
}
export const AI_STORAGE_KEY = 'mat-die.ai-settings.v2';
export const AI_LEGACY_STORAGE_KEY = 'mat-die.ai-settings.v1';
export function loadAISettings(): AISettings {
  try {
    const current = localStorage.getItem(AI_STORAGE_KEY);
    if (current !== null) {
      const parsed = storedSettings.safeParse(JSON.parse(current));
      if (parsed.success) {
        const settings = createAISettings(parsed.data.settings.lastPreset);
        Object.assign(settings, parsed.data.settings);
        return settings.difficulty === 'custom' ? settings : selectAIPreset(settings, settings.difficulty);
      }
    }
    const legacy = legacySettings.safeParse(JSON.parse(localStorage.getItem(AI_LEGACY_STORAGE_KEY) ?? 'null'));
    if (legacy.success) {
      const saved = legacy.data.settings;
      const p = cloneAIParameters(AI_PRESETS[saved.lastPreset]);
      const { internal, information: info, ...values } = saved.parameters;
      Object.assign(p, values, { controlAdaptation: saved.parameters.controlAdaptation ?? p.controlAdaptation });
      for (const key of Object.keys(AI_ESTIMATION_LABELS) as AIEstimationKey[]) p.estimation[key].mode = internal;
      p.hiddenMemoryMs = 3000;
      p.hiddenAttacks = internal === 'exact' ? 'exact' : 'inferred';
      p.information = {
        health: info.resources, mana: info.resources, attackCooldowns: info.cooldowns, skillCooldowns: info.cooldowns,
        statuses: info.statuses, statusTimers: info.statuses, projectiles: info.projectiles, meleeHitboxes: info.projectiles,
        hazards: info.hazards, wind: info.environment, lightning: info.environment, recoveryZones: info.environment, vines: info.environment,
      };
      const migrated = createAISettings(saved.lastPreset);
      Object.assign(migrated, saved, { parameters: p });
      const settings = migrated.difficulty === 'custom' ? migrated : selectAIPreset(migrated, migrated.difficulty);
      saveAISettings(settings);
      return settings;
    }
  } catch { /* Storage can be unavailable in private or embedded browsers. */ }
  return createAISettings();
}
export function saveAISettings(settings: AISettings): void {
  try { localStorage.setItem(AI_STORAGE_KEY, JSON.stringify({ version: 2, settings })); }
  catch { /* Settings still work for this session when storage is unavailable. */ }
}
