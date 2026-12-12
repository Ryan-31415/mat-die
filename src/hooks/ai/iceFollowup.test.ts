import { mkdirSync, writeFileSync } from 'node:fs';
import { afterAll, describe, expect, it, vi } from 'vitest';
import { CHARACTERS, type CharacterType } from '@/types/game';
import { AI_PRESET_IDS, createAISettings, NEUTRAL_AI_TRAITS } from '@/types/ai';
import { createAttackHitbox, createHazardZone, createProjectile } from '@/types/projectile';
import { loadFrozenAI, type FrozenAIAPI } from '@/test/aiBaseline';
import { cpuScene } from '@/test/aiCpuScenes';
import { firstContactFreezeChance, iceSceneEffect } from '@/test/stage4IceScenes';
import { chooseCombat } from './combat';
import { decideAI } from './controller';
import { createDifficultyRuntime, createDifficultySession, stepDifficulty } from './difficulty';
import { iceFreezeFollowup } from './iceFreeze';
import { createOpponentModel } from './learning';
import { createPerceptionMemory, perceiveWorld } from './perception';
import { prepareAIFrame, type AIWorld } from './world';

function assertCombat(api: FrozenAIAPI): asserts api is FrozenAIAPI & { chooseCombat: typeof chooseCombat } {
  if (typeof Reflect.get(api, 'chooseCombat') !== 'function') throw new Error('Missing frozen combat export');
}
const before = loadFrozenAI('docs/stage4-c/A.cjs').api;
assertCombat(before);
const reports: unknown[] = [];
afterAll(() => { mkdirSync('docs/stage4-c', { recursive: true }); writeFileSync('docs/stage4-c/fixed-scenes-final.json', JSON.stringify(reports, null, 2) + '\n'); });
const action = { direction: 0 as const, jump: false, drop: false };
function scene(): AIWorld {
  const world = cpuScene(0, 'ice-mage', 'wasteland');
  Object.assign(world.players[0], { x: 450, y: 440, mana: 0, isGrounded: true });
  Object.assign(world.players[1], { x: 150, y: 440, mana: 60, facingRight: true, isGrounded: true, attackCooldownRemaining: 0 });
  return world;
}
const fixtures = [
  ...[0,1,2,3,4].map(gauge => ({ name: 'gauge ' + gauge, gauge, unchanged: true })),
  { name: 'frozen: basic ready, avalanche overtakes', frozen: 1000, expectedSkill: false },
  { name: 'frozen: basic in flight, cooldown active', frozen: 1000, pending: true, attackCooldown: 800, expectedSkill: false },
  { name: 'frozen: no basic opportunity', frozen: 1000, attackCooldown: 800, expectedSkill: true },
  { name: 'freeze expires before basic arrival', frozen: 250, expectedSkill: true },
  { name: 'freeze boundary is too close to forecast quantization', frozen: 375, expectedSkill: true },
  { name: 'freeze expired', frozen: 0, unchanged: true },
  { name: 'close range: basic resolves before queued skill', frozen: 1000, x: 170, expectedSkill: true },
  { name: 'one avalanche row but basic misses', frozen: 1000, y: 350, expectedSkill: true },
  { name: 'multiple rows, unfrozen', gauge: 4, unchanged: true },
  { name: 'different-height platform', y: 350, map: 'default' as const, unchanged: true },
  { name: 'moving right', vx: 130, unchanged: true },
  { name: 'jumping', vy: -180, y: 300, unchanged: true },
  { name: 'falling', vy: 280, y: 280, unchanged: true },
  { name: 'jungle vine blocks the basic followup', frozen: 1000, vine: true, unchanged: true },
  { name: 'front shield', frozen: 1000, shield: true, expectedSkill: false },
  { name: 'invulnerable', frozen: 1000, invulnerable: true, expectedSkill: false },
  { name: 'evading', frozen: 1000, evading: true, expectedSkill: false },
  { name: 'ninja dodge reserve', frozen: 1000, dodge: true, unchanged: true },
  { name: 'insufficient mana', frozen: 1000, mana: 34, expectedSkill: false },
  { name: 'skill cooldown', frozen: 1000, skillCooldown: 100, expectedSkill: false },
  { name: 'blizzard overlap', frozen: 1500, blizzard: true, expectedSkill: false },
  { name: 'graveyard warning and soul', frozen: 1000, map: 'graveyard' as const, expectedSkill: false },
  { name: 'volcano landing risk', frozen: 1000, map: 'volcano' as const },
  { name: 'imperfect status timer', frozen: 1000, estimatedTimers: true, unchanged: true },
  { name: 'no status authority', frozen: 1000, hiddenStatus: true, unchanged: true },
  { name: 'prediction disabled', frozen: 1000, noPrediction: true, unchanged: true },
  { name: 'low character understanding', frozen: 1000, lowUnderstanding: true, unchanged: true },
  { name: 'no timer authority', frozen: 1000, hiddenTimers: true, unchanged: true },
  { name: 'ultimate retains priority', frozen: 1000, mana: 100, unchanged: true },
];

describe('one selective Ice Mage candidate', () => {
  it.each(fixtures)('$name', fixture => {
    let world = scene();
    if ('map' in fixture && fixture.map) { const other = cpuScene(0, 'ice-mage', fixture.map); world.mapId = other.mapId; world.platforms = other.platforms; }
    let enemy = world.players[0], self = world.players[1];
    Object.assign(enemy, { x: 'x' in fixture ? fixture.x : 450, y: 'y' in fixture ? fixture.y : 440,
      freezeGauge: 'gauge' in fixture ? fixture.gauge : 0, isFrozen: 'frozen' in fixture && !!fixture.frozen,
      frozenDuration: 'frozen' in fixture ? fixture.frozen : 0, isShielding: 'shield' in fixture,
      isInvulnerable: 'invulnerable' in fixture, isEvading: 'evading' in fixture, dodgesRemaining: 'dodge' in fixture ? 1 : 0,
      velocityX: 'vx' in fixture ? fixture.vx : 0, velocityY: 'vy' in fixture ? fixture.vy : 0 });
    if ('shield' in fixture) enemy.character = CHARACTERS.gladiator;
    if ('dodge' in fixture) enemy.character = CHARACTERS.ninja;
    Object.assign(self, { mana: 'mana' in fixture ? fixture.mana : 60, attackCooldownRemaining: 'attackCooldown' in fixture ? fixture.attackCooldown : 0,
      skillCooldownRemaining: 'skillCooldown' in fixture ? fixture.skillCooldown : 0 });
    const parameters = createAISettings('perfect').parameters;
    if ('estimatedTimers' in fixture) parameters.estimation.durations.mode = 'estimated';
    if ('noPrediction' in fixture) parameters.prediction = 0;
    if ('lowUnderstanding' in fixture) parameters.character = 25;
    if ('pending' in fixture) world.projectiles = [createProjectile('snowball', 2, 170, 460, 725, 0, 16, { now: world.now - 16, random: () => .5 })];
    if ('vine' in fixture) { world.mapId = 'jungle'; world.vineShields = [{ id:'vine', x:300,y:350,width:40,height:140,hp:1,createdAt:world.now,duration:5000 }]; }
    if ('blizzard' in fixture) world.hazardZones = [{ ...createHazardZone('blizzard', 2, 300, 280, .32, 6000),createdAt:world.now }];
    if (world.mapId === 'graveyard') { world.lightningStrikes = [{x:450,warningStart:9500,struck:false}]; world.soulZones = [{id:'soul',x:400,y:400,width:100,height:80,createdAt:world.now,duration:5000}]; }
    if ('hiddenStatus' in fixture || 'hiddenTimers' in fixture) {
      if ('hiddenStatus' in fixture) parameters.information.statuses = false;
      if ('hiddenTimers' in fixture) parameters.information.statusTimers = false;
      world = perceiveWorld(world, parameters, createPerceptionMemory(), world.now, () => .5, 2).world;
      enemy = world.players[0]; self = world.players[1];
    }
    const snapshot = structuredClone(world);
    const targetAt = (time:number) => ({x:enemy.x + enemy.velocityX*time,y:enemy.y + enemy.velocityY*time});
    const frame = prepareAIFrame(world, {forecasts:parameters.forecasts,random:()=>.5});
    const randomA = vi.fn(()=>.5), randomC = vi.fn(()=>.5);
    const a = before.chooseCombat(frame,self,enemy,createOpponentModel(),action,true,false,'pressure',targetAt,false,{parameters,traits:NEUTRAL_AI_TRAITS,random:randomA});
    const c = chooseCombat(frame,self,enemy,createOpponentModel(),action,true,false,'pressure',targetAt,false,{parameters,traits:NEUTRAL_AI_TRAITS,random:randomC});
    if ('expectedSkill' in fixture) expect(c.skill).toBe(fixture.expectedSkill);
    if ('unchanged' in fixture) expect(c).toEqual(a);
    expect(c.attack).toBe(a.attack); expect(c.ultimate).toBe(a.ultimate); expect(c.action).toEqual(a.action);
    expect(randomC.mock.calls.length).toBe(randomA.mock.calls.length);
    const runtimeA = before.decideAI(frame,self,createOpponentModel(),undefined,{parameters,traits:NEUTRAL_AI_TRAITS,random:()=>.5});
    const runtimeC = decideAI(frame,self,createOpponentModel(),undefined,{parameters,traits:NEUTRAL_AI_TRAITS,random:()=>.5});
    for (const key of ['a','d','w','s','space','arrowLeft','arrowRight','arrowUp','arrowDown','f','shift','h','backslash'] as const)
      expect(runtimeC.keys[key]).toBe(runtimeA.keys[key]);
    expect(world).toEqual(snapshot);
    reports.push({ scene:fixture.name, A:{skill:a.skill,attack:a.attack,ultimate:a.ultimate,action:a.action,randomDraws:randomA.mock.calls.length,memory:runtimeA.memory},
      C:{skill:c.skill,attack:c.attack,ultimate:c.ultimate,action:c.action,randomDraws:randomC.mock.calls.length,memory:runtimeC.memory},
      mana:self.mana,cooldown:self.skillCooldownRemaining,manaCost:self.character!.skill.manaCost,
      effect:iceSceneEffect(world,self,enemy,targetAt,parameters),
      difference:a.skill===c.skill?'same admission':'delay avalanche to preserve frozen bonus for the earlier valid basic followup' });
  });
  it('does not protect a basic attack rejected by the original aggression roll', () => {
    const world=scene(),self=world.players[1],enemy=world.players[0],parameters=createAISettings('perfect').parameters;
    enemy.isFrozen=true; enemy.frozenDuration=1000;
    const traits={...NEUTRAL_AI_TRAITS,aggression:.1}, aRng=vi.fn(()=>.5),cRng=vi.fn(()=>.5);
    const frame=prepareAIFrame(world,{forecasts:parameters.forecasts,random:()=>.5});
    const a=before.chooseCombat(frame,self,enemy,createOpponentModel(),action,true,false,'pressure',()=>enemy,false,{parameters,traits,random:aRng});
    const c=chooseCombat(frame,self,enemy,createOpponentModel(),action,true,false,'pressure',()=>enemy,false,{parameters,traits,random:cRng});
    expect(a).toMatchObject({attack:false,skill:true}); expect(c).toEqual(a); expect(cRng.mock.calls.length).toBe(aRng.mock.calls.length);
  });
  it('ignores a reflected or already earlier observed snowball followup', () => {
    const world=scene(),self=world.players[1],enemy=world.players[0],parameters=createAISettings('perfect').parameters;
    enemy.isFrozen=true; enemy.frozenDuration=1000;
    const timing={avalanche:.3,avalancheDamage:.8,basicDamage:16};
    world.projectiles=[createProjectile('snowball',2,170,460,725,0,16,{now:world.now,random:()=>.5})];
    world.attackHitboxes=[createAttackHitbox(1,300,420,40,70,16,1000,true,450,{now:world.now,random:()=>.5})];
    expect(iceFreezeFollowup(prepareAIFrame(world),self,enemy,()=>enemy,timing,{parameters,traits:NEUTRAL_AI_TRAITS,random:()=>.5})).toBeUndefined();
    world.attackHitboxes=[]; world.projectiles[0].x=350;
    expect(iceFreezeFollowup(prepareAIFrame(world),self,enemy,()=>enemy,timing,{parameters,traits:NEUTRAL_AI_TRAITS,random:()=>.5})).toBeUndefined();
  });
  it('limits a followup to existing horizons and consumes no prediction RNG', () => {
    const world=scene(),self=world.players[1],enemy=world.players[0],parameters=createAISettings('perfect').parameters;
    enemy.isFrozen=true; enemy.frozenDuration=1000; parameters.forecasts.opponent.horizonMs=200;
    const frame=prepareAIFrame(world,{forecasts:parameters.forecasts,random:()=>.5}),target=vi.fn(()=>enemy),random=vi.fn(()=>.5);
    expect(iceFreezeFollowup(frame,self,enemy,target,{avalanche:.1,avalancheDamage:.8,basic:.4,basicDamage:16},{parameters,traits:NEUTRAL_AI_TRAITS,random})).toBeUndefined();
    expect(random).not.toHaveBeenCalled(); expect(target).not.toHaveBeenCalled();
  });
  it('labels first-contact stack probabilities without claiming repeated-hit certainty', () => {
    expect(firstContactFreezeChance(4,2)).toBeCloseTo(.4375);
    expect(firstContactFreezeChance(3,2)).toBeCloseTo(.0625);
    expect(firstContactFreezeChance(0,4)).toBe(0);
  });
});

describe('independent current-main runtime comparison', () => {
  it('preserves perfect RNG and non-skill memory when frozen-target skill keys differ', () => {
    const world=scene(),settings=createAISettings('perfect');
    world.players[0].isFrozen=true; world.players[0].frozenDuration=1000;
    for(const trait of Object.values(settings.traits)){trait.automatic=false;trait.value=1;}
    let a=before.createDifficultyRuntime(before.createDifficultySession(731)),c=createDifficultyRuntime(createDifficultySession(731)),differences=0;
    const transitions:unknown[]=[];
    for(const offset of [0,100,200]) {
      const observation={...world,now:world.now+offset,deltaTime:offset?100:world.deltaTime};
      a=before.stepDifficulty(observation,settings,a);c=stepDifficulty(observation,settings,c);
      expect(c.session).toEqual(a.session);
      // lastKeys records the changed skill intent; every other memory field and key must agree.
      expect(c.memory).toEqual({...a.memory,lastKeys:{...a.memory?.lastKeys,enter:c.memory?.lastKeys?.enter}});
      expect(c.memory?.lastKeys?.enter).toBe(c.keys.enter);
      if(a.keys.enter!==c.keys.enter)differences++;
      for(const key of ['arrowLeft','arrowRight','arrowUp','arrowDown','shift','backslash'] as const)expect(c.keys[key]).toBe(a.keys[key]);
      transitions.push({offset,A:{keys:a.keys,memory:a.memory,randomState:a.session.randomState},C:{keys:c.keys,memory:c.memory,randomState:c.session.randomState}});
    }
    expect(differences).toBeGreaterThan(0);
    writeFileSync('docs/stage4-c/frozen-runtime.json',JSON.stringify(transitions,null,2)+'\n');
  });
  it('preserves non-target nine characters and non-frozen Ice Mage inputs, memory and RNG', () => {
    let others=0,ice=0;
    for(const character of Object.keys(CHARACTERS) as CharacterType[])
      for(const map of ['default','wasteland','graveyard','jungle','volcano'] as const)
        for(const preset of AI_PRESET_IDS) for(const variant of [0,1]) {
          const world=cpuScene(variant?6:0,character,map,variant),settings=createAISettings(preset);
          let a=before.createDifficultyRuntime(before.createDifficultySession(731)),c=createDifficultyRuntime(createDifficultySession(731));
          for(const offset of [0,500,1000]) {
            const observed={...world,now:world.now+offset,deltaTime:offset?500:world.deltaTime};
            a=before.stepDifficulty(observed,settings,a); c=stepDifficulty(observed,settings,c);
            expect(c,`${character}/${map}/${preset}/${variant}/${offset}`).toEqual(a);
            if(character==='ice-mage')ice++;else others++;
          }
        }
    expect(others).toBe(1350);expect(ice).toBe(150);
  },60000);
});
