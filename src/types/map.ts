import { Platform } from './platform';

export type MapId = 'default' | 'wasteland' | 'graveyard' | 'jungle' | 'volcano';

export interface MapEnvironmentEffect {
  type: 'sandstorm' | 'lightning' | 'soul-zone' | 'falling-leaves' | 'vine-shield' | 'lava-floor';
}

export interface GameMap {
  id: MapId;
  name: string;
  nameKo: string;
  description: string;
  platforms: Platform[];
  bgGradient: string; // tailwind gradient classes
  arenaStyle: React.CSSProperties;
  groundStyle?: React.CSSProperties;
  environmentEffects: MapEnvironmentEffect[];
  hasLavaFloor?: boolean;
}

export { MAPS } from '@/game/maps/catalog';
