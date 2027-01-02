import type { ArenaPlayback } from './playback';
import type { GameEngineState } from '@/engine/round';
import type { MapId } from '@/types/map';

export type ArenaFrame = Readonly<Pick<GameEngineState,
  'now' | 'combatVisual' | 'players' | 'clones' | 'platforms' |
  'projectiles' | 'hazardZones' | 'explosionEffects' | 'isPaused' |
  'isRoundActive' | 'roundWinner' | 'sandstormActive' |
  'sandstormDirection' | 'lightningStrikes' | 'soulZones' |
  'vineShields' | 'fallingLeaves'>>;

// The engine can mutate nested objects. The renderer borrows this frame only during draw.
export interface ArenaRenderer {
  draw(frame: ArenaFrame, mapId: MapId, presentationMs: number, timeline?: boolean): void;
  snapshot(): ArenaPlayback;
  dispose(): void;
}
