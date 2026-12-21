import type { CharacterType } from '@/types/game';
import type { CharacterAbilities } from './context';
import { rocketeer } from './rocketeer';
import { archer } from './archer';
import { mage } from './mage';
import { ninja } from './ninja';
import { hunter } from './hunter';
import { reaper } from './reaper';
import { ice_mage } from './ice-mage';
import { hacker } from './hacker';
import { gladiator } from './gladiator';
import { scientist } from './scientist';

export const abilities: Record<CharacterType, CharacterAbilities> = {
  rocketeer, archer, mage, ninja, hunter, reaper, 'ice-mage': ice_mage, hacker, gladiator, scientist,
};
