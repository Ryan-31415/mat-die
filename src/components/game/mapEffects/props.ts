import type { Player } from '@/types/game';
import type { MapId } from '@/types/map';

export interface MapEffectsRendererProps {
  now?: number;
  visualTime?: number;
  mapId: MapId;
  players: [Player, Player];
  isRoundActive: boolean;
  sandstormActive?: boolean;
  sandstormDirection?: 'left' | 'right';
  lightningStrikes?: Array<{
    id: string;
    x: number;
    targetPlayerId: 1 | 2;
    warningStart: number;
    struck: boolean;
  }>;
  soulZones?: Array<{
    id: string;
    x: number;
    y: number;
    width: number;
    height: number;
    createdAt: number;
    duration: number;
  }>;
  vineShields?: Array<{
    id: string;
    x: number;
    y: number;
    width: number;
    height: number;
    hp: number;
    createdAt: number;
    destroyedAt?: number;
  }>;
  fallingLeaves?: Array<{
    id: string;
    x: number;
    y: number;
    rotation: number;
  }>;
  lavaPhase?: number;
}
