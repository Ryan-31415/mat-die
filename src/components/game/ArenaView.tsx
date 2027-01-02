import ArenaScene, { type ArenaPreview } from './arena/ArenaScene';
import { ARENA, type Character } from '@/types/game';
import { MAPS, type MapId } from '@/types/map';
import type { GameEngineState } from '@/engine/round';
const ArenaView = ({ state, preview, timeline = false, thumbnail = false, mapId, player1Character, player2Character, children }: {
  preview?: ArenaPreview;
  timeline?: boolean;
  thumbnail?: boolean;
  state: GameEngineState;
  mapId: MapId;
  player1Character: Character;
  player2Character: Character;
  children?: React.ReactNode;
}) => {
  const map = MAPS[mapId];
  return (
    <div
      className={`arena-frame relative border-4 border-primary/50 rounded-lg overflow-hidden bg-gradient-to-b ${map.bgGradient}`}
      style={{ width: ARENA.width, height: ARENA.height, ...map.arenaStyle }}
    >
      <ArenaScene gameState={state} mapId={mapId} player1Character={player1Character} player2Character={player2Character}
        timeline={timeline} preview={thumbnail ? { backend: 'dom' } : preview} />
      {children}
    </div>
  );
};

export default ArenaView;
