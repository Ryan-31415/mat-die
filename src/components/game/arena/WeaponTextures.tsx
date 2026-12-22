import { memo } from 'react';
import { weaponTextureKey } from '@/rendering/arena/textureAssets';
import { BatArtwork, RocketArtwork } from '../projectiles/ProjectileArtwork';
import { WEAPONS } from '@/engine/weaponDefinitions';
import { WeaponArtwork } from '../weapons/WeaponVisual';
import type { CharacterType } from '@/types/game';

const variants = (Object.keys(WEAPONS) as CharacterType[]).flatMap(id => {
  const main = { id, poison: false, released: false, napalm: false, buff: false };
  if (id === 'gladiator') return [main, { ...main, buff: true }];
  if (id === 'archer') return [main, { ...main, poison: true }, { ...main, released: true }];
  if (id === 'rocketeer') return [main, { ...main, napalm: true }];
  return [main];
});

function WeaponTextures() {
  return variants.map(({ id, poison, released, napalm, buff }) => {
    const key = weaponTextureKey(id, poison, released, napalm, buff);
    const { width, height, viewBox } = WEAPONS[id];
    return (
      <svg key={key} data-arena-texture={key} xmlns="http://www.w3.org/2000/svg" width={width} height={height} viewBox={viewBox}>
        <g stroke="#172033" strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round">
          <WeaponArtwork id={id} poison={poison} released={released} napalm={napalm} />
        </g>
        {buff && <path d="M25 9 H66" stroke="#fb923c" strokeWidth="1" />}
      </svg>
    );
  });
}

const rocketTextures = [
  { id: 'rocket', color: '#ef4444', napalm: false },
  { id: 'rocket-napalm', color: '#ef4444', napalm: true },
  { id: 'homing-rocket', color: '#3b82f6', napalm: false },
  { id: 'homing-rocket-napalm', color: '#3b82f6', napalm: true },
];

export const ArenaTextures = memo(function ArenaTextures() {
  return <>
    <WeaponTextures />
    {rocketTextures.map(({ id, color, napalm }) =>
      <svg key={id} data-arena-texture={id} xmlns="http://www.w3.org/2000/svg" width="60" height="44" viewBox="-12 -10 60 44">
        <g filter={napalm ? 'drop-shadow(0 0 6px #f97316)' : undefined}>
          <RocketArtwork color={color} napalm={napalm} pathsOnly />
        </g>
      </svg>,
    )}
    <svg data-arena-texture="bat" xmlns="http://www.w3.org/2000/svg" width="76" height="76" viewBox="-13 -13 76 76">
      <g filter="drop-shadow(0 0 8px #312e81)"><BatArtwork pathsOnly /></g>
    </svg>
  </>;
});
