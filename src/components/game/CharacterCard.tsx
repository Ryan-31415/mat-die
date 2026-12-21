import { characterIcons } from './characterIcons';
import { Card,CardContent,CardDescription,CardHeader,CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Character } from '@/types/game';
import {
Sword,Wind,Heart,
Droplet
} from 'lucide-react';

const CharacterCard = ({
  character,
  isSelected,
  onClick,
  playerLabel,
}: {
  character: Character;
  isSelected: boolean;
  onClick: () => void;
  playerLabel?: string;
}) => {
  return (
    <Card
      className={`h-full min-w-0 break-words cursor-pointer transition-all duration-200 hover:scale-105 ${isSelected
        ? 'ring-2 ring-primary shadow-lg scale-105'
        : 'hover:shadow-md'
        }`}
      onClick={onClick}
    >
      <CardHeader className="p-4 pb-2">
        <div className="flex items-center justify-between">
          <div
            className="w-12 h-12 rounded-lg flex items-center justify-center text-primary-foreground"
            style={{ backgroundColor: character.color }}
          >
            {characterIcons[character.id]}
          </div>
          {playerLabel && (
            <Badge variant="default" className="text-xs">
              {playerLabel}
            </Badge>
          )}
        </div>
        <CardTitle className="text-lg mt-2">{character.nameKo}</CardTitle>
        <CardDescription className="text-xs">{character.name}</CardDescription>
      </CardHeader>
      <CardContent className="p-4 pt-0 space-y-3">
        {/* Stats */}
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-2 text-xs">
          <div className="flex items-center gap-1">
            <Heart className="w-3 h-3 text-red-500" />
            <span>체력: {character.maxHealth}</span>
          </div>
          <div className="flex items-center gap-1">
            <Droplet className="w-3 h-3 text-blue-500" />
            <span>마나 재생력: {character.manaRegen}/s</span>
          </div>
          <div className="flex items-center gap-1">
            <Sword className="w-3 h-3 text-orange-500" />
            <span>공격력: {character.attackDamage}</span>
          </div>
          <div className="flex items-center gap-1">
            <Wind className="w-3 h-3 text-green-500" />
            <span>속도: {character.speed}</span>
          </div>
        </div>

        {/* Passive */}
        {character.passive && (
          <div className="bg-muted/50 rounded-md p-2">
            <p className="text-xs font-medium text-emerald-600">패시브</p>
            <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{character.passive}</p>
          </div>
        )}

        {/* Basic Attack */}
        <div className="bg-muted/50 rounded-md p-2">
          <p className="text-xs font-medium text-orange-600">일반 공격</p>
          <p className="text-xs text-muted-foreground mt-1 line-clamp-2">
            {character.attackDescription}
          </p>
        </div>

        {/* Skill */}
        <div className="bg-muted/50 rounded-md p-2">
          <div className="flex flex-wrap items-center justify-between gap-1">
            <p className="text-xs font-medium text-blue-600">{character.skill.name}</p>
            <Badge variant="outline" className="text-[10px]">
              마나 {character.id !== "gladiator" ? character.skill.manaCost : character.skill.manaCost * 10}{character.id !== "gladiator" ? "%" : "%/s"}
            </Badge>
          </div>
          <p className="text-xs text-muted-foreground mt-1 line-clamp-2">
            {character.skill.description}
          </p>
        </div>

        {/* Ultimate */}
        <div className="bg-muted/50 rounded-md p-2">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-purple-600">{character.ultimate.name}</p>
            <Badge variant="outline" className="text-[10px]">
              궁극기
            </Badge>
          </div>
          <p className="text-xs text-muted-foreground mt-1 line-clamp-2">
            {character.ultimate.description}
          </p>
        </div>
      </CardContent>
    </Card>
  );
};

export default CharacterCard;
