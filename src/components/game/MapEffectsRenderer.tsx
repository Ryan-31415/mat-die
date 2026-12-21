import { WastelandEffects } from './mapEffects/WastelandEffects';
import { GraveyardEffects } from './mapEffects/GraveyardEffects';
import { JungleEffects } from './mapEffects/JungleEffects';
import { VolcanoEffects } from './mapEffects/VolcanoEffects';
import type { MapEffectsRendererProps } from './mapEffects/props';

const MapEffectsRenderer = ({ now = Date.now(), visualTime = 0,
  mapId,
  players,
  isRoundActive,
  sandstormActive,
  sandstormDirection,
  lightningStrikes = [],
  soulZones = [],
  vineShields = [],
  fallingLeaves = [],
}: MapEffectsRendererProps) => {
  switch (mapId) {
    case 'wasteland': return <WastelandEffects visualTime={visualTime} sandstormActive={sandstormActive} sandstormDirection={sandstormDirection} />;
    case 'graveyard': return <GraveyardEffects now={now} visualTime={visualTime} lightningStrikes={lightningStrikes} soulZones={soulZones} />;
    case 'jungle': return <JungleEffects now={now} vineShields={vineShields} fallingLeaves={fallingLeaves} />;
    case 'volcano': return <VolcanoEffects visualTime={visualTime} players={players} isRoundActive={isRoundActive} />;
    case 'default': return null;
  }
};

export default MapEffectsRenderer;
