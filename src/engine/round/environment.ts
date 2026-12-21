import type { MapId } from '@/types/map';
import type { EnvironmentState,EnvironmentUpdate } from './environment/context';
import { updateWasteland } from './environment/wasteland';
import { updateGraveyard } from './environment/graveyard';
import { updateJungle } from './environment/jungle';
import { updateVolcano } from './environment/volcano';

const updateByMap: Record<MapId, ((context: EnvironmentUpdate & { state: EnvironmentState }) => void) | undefined> = {
  default: undefined,
  wasteland: updateWasteland,
  graveyard: updateGraveyard,
  jungle: updateJungle,
  volcano: updateVolcano,
};

export function updateEnvironment(context: EnvironmentUpdate): EnvironmentState {
  const { prev, mapId } = context;
  const { sandstormActive, sandstormDirection, sandstormTimer, nextSandstormTime,
    lightningStrikes, nextLightningTime, soulZones, nextSoulZoneTime,
    vineShields, nextVineTime, lastLavaDamage, fallingLeaves } = prev;
  const state = { sandstormActive, sandstormDirection, sandstormTimer, nextSandstormTime,
    lightningStrikes, nextLightningTime, soulZones, nextSoulZoneTime,
    vineShields, nextVineTime, lastLavaDamage, fallingLeaves };
  updateByMap[mapId]?.({ ...context, state });
  return state;
}
