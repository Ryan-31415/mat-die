import type { BasicAttackVisual, CombatVisualState } from '@/types/combatVisual';
import { WEAPONS } from './weaponDefinitions';

/** One shared engine clock, and at most one live motion per actor. */
export function advanceCombatVisual(previous: CombatVisualState, deltaMs: number): CombatVisualState {
  const time = previous.time + Math.max(0, deltaMs);
  const attacks: Record<string, BasicAttackVisual> = {};
  for (const [actor, attack] of Object.entries(previous.attacks)) {
    if (time - attack.startedAt < WEAPONS[attack.characterId].durationMs) attacks[actor] = attack;
  }
  return { ...previous, time, sequences: { ...previous.sequences }, attacks };
}
