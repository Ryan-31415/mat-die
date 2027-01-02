import type { ArenaPlayback } from '@/rendering/arena/playback';
import { useLayoutEffect, useState } from 'react';
import DomArenaScene, { type ArenaSceneProps } from './DomArenaScene';
import WebGLArenaScene from './WebGLArenaScene';

export interface ArenaPaint {
  backend: 'dom' | 'webgl2';
  x: number;
  roundId: number;
}

export interface ArenaPreview {
  backend: 'dom' | 'webgl2';
  passThrough?: boolean;
  onPaint?: (paint: ArenaPaint) => void;
}

function ObservedDomScene({ preview, resume, ...scene }: ArenaSceneProps & { preview?: ArenaPreview; resume?: ArenaPlayback }) {
  const [handoff] = useState(() => resume && {
    now: scene.gameState.now, roundId: scene.gameState.combatVisual.roundId,
  });
  const sameRound = handoff && handoff.roundId === scene.gameState.combatVisual.roundId;
  useLayoutEffect(() => {
    preview?.onPaint?.({
      backend: 'dom',
      x: scene.gameState.players[0].x,
      roundId: scene.gameState.combatVisual.roundId,
    });
  }, [preview, scene.gameState]);
  return <DomArenaScene {...scene} resumeAt={sameRound ? handoff.now : undefined} resume={sameRound ? resume : undefined} />;
}

const defaultPreview: ArenaPreview = { backend: 'webgl2' };

export default function ArenaScene({ preview = defaultPreview, ...scene }: ArenaSceneProps & { preview?: ArenaPreview }) {
  const [fallback, setFallback] = useState<ArenaPlayback>();
  if (preview.backend === 'dom' || typeof WebGL2RenderingContext === 'undefined' || fallback) {
    return <ObservedDomScene {...scene} preview={preview} resume={scene.timeline ? undefined : fallback} />;
  }
  return <WebGLArenaScene {...scene} preview={preview} onFailure={setFallback} />;
}
