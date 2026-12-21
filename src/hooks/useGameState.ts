import { useState,useCallback,useRef,useEffect,useReducer } from 'react';
import { initialMatchProgress,scoreRound,type MatchProgress,type Winner } from '@/engine/match';
import { loadAISettings,saveAISettings } from '@/ai/settingsStorage';
import { DEFAULT_SETTINGS,type GameScreen,type GameSettings,type Character,type GameMode } from '@/types/game';
import type { MapId } from '@/types/map';
import { createAILearningSession } from '@/ai/difficulty/state';
import { createDifficultySession } from '@/ai/difficulty/difficulty';

interface GameFlow {
  screen: GameScreen;
  gameMode: GameMode;
  player1Character: Character | null;
  player2Character: Character | null;
  selectedMap: MapId;
  progress: MatchProgress;
}

type GameFlowAction =
  | { type: 'show'; screen: GameScreen }
  | { type: 'start'; mode: GameMode }
  | { type: 'selectCharacter'; player: 1 | 2; character: Character }
  | { type: 'confirmCharacters'; player1: Character; player2: Character }
  | { type: 'confirmMap'; map: MapId }
  | { type: 'roundEnded'; winner: Winner; maxRounds: number }
  | { type: 'matchEnded'; progress: MatchProgress }
  | { type: 'menu' }
  | { type: 'rematch' };

function initialFlow(): GameFlow {
  return {
    screen: 'menu', gameMode: 'multi', player1Character: null, player2Character: null,
    selectedMap: 'default', progress: initialMatchProgress(),
  };
}

function reduceFlow(flow: GameFlow, action: GameFlowAction): GameFlow {
  switch (action.type) {
    case 'show':
      return { ...flow, screen: action.screen };
    case 'start':
      return {
        ...flow, screen: 'character-select', gameMode: action.mode, player1Character: null, player2Character: null,
        progress: initialMatchProgress(),
      };
    case 'selectCharacter':
      return action.player === 1
        ? { ...flow, player1Character: action.character }
        : { ...flow, player2Character: action.character };
    case 'confirmCharacters':
      return {
        ...flow, screen: flow.gameMode === 'single' ? 'ai-settings' : 'map-select',
        player1Character: action.player1, player2Character: action.player2,
        progress: { ...flow.progress, isOvertime: false, roundsCompleted: 0 },
      };
    case 'confirmMap':
      return { ...flow, screen: 'game', selectedMap: action.map };
    case 'roundEnded': {
      const progress = scoreRound(flow.progress, action.winner, action.maxRounds);
      return { ...flow, progress, screen: progress.matchWinner === null ? flow.screen : 'result' };
    }
    case 'matchEnded':
      return {
        ...flow, screen: 'result',
        progress: { ...flow.progress, scores: action.progress.scores, matchWinner: action.progress.matchWinner },
      };
    case 'menu':
      return {
        ...flow, screen: 'menu', player1Character: null, player2Character: null,
        progress: { ...flow.progress, scores: [0, 0], matchWinner: null },
      };
    case 'rematch':
      return { ...flow, screen: 'game', progress: initialMatchProgress() };
  }
}

export function useGameState() {
  const aiSessionRef = useRef(createAILearningSession());
  const [flow, dispatch] = useReducer(reduceFlow, undefined, initialFlow);
  const [settings, setSettings] = useState<GameSettings>(() => ({ ...DEFAULT_SETTINGS, ai: loadAISettings() }));
  useEffect(() => { saveAISettings(settings.ai); }, [settings.ai]);

  const goToScreen = useCallback((screen: GameScreen) => dispatch({ type: 'show', screen }), []);
  const startGame = useCallback((mode: GameMode) => {
    aiSessionRef.current = { ...createAILearningSession(), ...(mode === 'single' ? { difficulty: createDifficultySession() } : {}) };
    dispatch({ type: 'start', mode });
  }, []);
  const selectCharacter = useCallback((player: 1 | 2, character: Character) => {
    dispatch({ type: 'selectCharacter', player, character });
  }, []);
  const confirmCharacterSelection = useCallback((player1: Character, player2: Character) => {
    dispatch({ type: 'confirmCharacters', player1, player2 });
  }, []);
  const confirmAISettings = useCallback(() => goToScreen('map-select'), [goToScreen]);
  const goBackToCharacterSelect = useCallback(() => goToScreen('character-select'), [goToScreen]);
  const goBackFromMapSelect = useCallback(() => {
    goToScreen(flow.gameMode === 'single' ? 'ai-settings' : 'character-select');
  }, [flow.gameMode, goToScreen]);
  const confirmMapSelection = useCallback((map: MapId) => dispatch({ type: 'confirmMap', map }), []);
  const onMatchEnd = useCallback((progress: MatchProgress) => dispatch({ type: 'matchEnded', progress }), []);
  const endRound = useCallback((winner: Winner) => {
    dispatch({ type: 'roundEnded', winner, maxRounds: settings.maxRounds });
  }, [settings.maxRounds]);
  const returnToMenu = useCallback(() => {
    aiSessionRef.current = createAILearningSession();
    dispatch({ type: 'menu' });
  }, []);
  const rematch = useCallback(() => dispatch({ type: 'rematch' }), []);
  const { progress, ...selection } = flow;

  return {
    ...selection, ...progress, aiSessionRef, settings, setSettings,
    goToScreen, startGame, selectCharacter, confirmCharacterSelection, confirmAISettings, confirmMapSelection,
    goBackToCharacterSelect, goBackFromMapSelect, endRound, onMatchEnd, returnToMenu, rematch,
  };
}
