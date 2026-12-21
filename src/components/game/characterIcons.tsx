import { CharacterType } from '@/types/game';
import {
Sword,
Target,
Flame,
Wind,
Zap,Crosshair,
Skull,
Snowflake,
Terminal,
Rocket
} from 'lucide-react';

export const characterIcons: Record<CharacterType, React.ReactNode> = {
  rocketeer: <Rocket className="w-8 h-8" />,
  gladiator: <Sword className="w-8 h-8" />,
  archer: <Target className="w-8 h-8" />,
  mage: <Flame className="w-8 h-8" />,
  ninja: <Wind className="w-8 h-8" />,
  scientist: <Zap className="w-8 h-8" />,
  hunter: <Crosshair className="w-8 h-8" />,
  reaper: <Skull className="w-8 h-8" />,
  'ice-mage': <Snowflake className="w-8 h-8" />,
  hacker: <Terminal className="w-8 h-8" />,
};
