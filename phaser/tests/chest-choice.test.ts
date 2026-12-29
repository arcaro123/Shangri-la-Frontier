import {readFileSync} from 'node:fs';
import {expect,it} from 'vitest';
import {Journey} from '../src/campaign/journey';
import {fromQuery} from '../src/classes/loadout';
import {Legacy} from '../src/narrative/history';
import {check,restore,resumeQuery,revive,snapshot} from '../src/saves/snapshot';
import {curseDelay,equippedSkills,pairChestRewards} from '../src/world/chest-choice';
import {Expedition,worldFixture} from '../src/world/expedition';
import {generateRegion,spawnKeys} from '../src/world/generation';
import type {Landmark,Region} from '../src/world/region';

const read=(path:string)=>JSON.parse(readFileSync('public/fixture/'+path+'.json','utf8'));
const rules=read('world/rules'),catalog={f:read('fixture'),data:rules.campaign,book:read('home/home')};
const still={held:new Set<never>(),pressed:new Set<never>()};
function start(j?:Journey){
  const r=generateRegion(rules,0,415,undefined,'compact-flat-biome');
  return new Expedition(worldFixture(catalog.f,r,new URLSearchParams()),r,'',j);
}
function interact(g:Expedition,p:(o:Landmark)=>boolean){
  const i=g.r.objects.findIndex(p),o=g.r.objects[i];
  expect(o).toBeDefined();
  g.setPosition([o.x,o.y]);
  expect(g.use()).toBe(true);
  return {i,o};
}

it('previews an ability and keeps both slots and cooldowns until a specific replacement is accepted',()=>{
  const g=start(),before=equippedSkills(g);
  g.arena.skills.cooldowns[0]=1.25;
  g.arena.skills.cooldowns[1]=2.5;
  const {i}=interact(g,o=>o.kind==='chest'&&o.reward?.kind==='skill');
  expect(g.pendingChest?.index).toBe(i);
  expect(g.cleared.has(i)).toBe(false);
  expect(equippedSkills(g)).toEqual(before);
  const tick=g.arena.ticks;
  g.step(1/60,still);expect(g.arena.ticks).toBe(tick);
  g.cancelChest();
  expect(g.cleared.has(i)).toBe(false);expect(g.use()).toBe(true);
  const id=g.pendingChest!.skill;
  expect(g.claimChest('weapon')).toBe(false);
  expect(g.claimChest(1)).toBe(true);
  expect(g.claimChest(0)).toBe(false);
  expect(g.cleared.has(i)).toBe(true);
  expect(equippedSkills(g)).toEqual([before[0],id]);
  expect(g.arena.skills.cooldowns).toEqual([1.25,2.5]);
});

it('offers one reward from the same existing chest and never equips a weapon silently',()=>{
  const g=start(),kit=g.arena.p.kit.slice(),before=equippedSkills(g);
  const {i}=interact(g,o=>o.kind==='chest'&&!!o.reward?.pairedSkill);
  const offer=g.pendingChest!;
  expect(offer.index).toBe(i);expect(offer.weapon).toBeTruthy();expect(offer.skill).toBeTruthy();
  expect(g.claimChest('weapon')).toBe(true);
  expect(g.claimChest(1)).toBe(false);
  expect(g.weaponLoot.drops.map(d=>d.gear.id)).toEqual([offer.weapon]);
  expect(g.arena.p.kit).toEqual(kit);
  expect(equippedSkills(g)).toEqual(before);
  expect(g.cleared.has(i)).toBe(true);
  const other=start();
  interact(other,o=>o.kind==='chest'&&!!o.reward?.pairedSkill);
  expect(other.claimChest(0)).toBe(true);
  expect(other.weaponLoot.drops).toHaveLength(0);
});

it('does not reindex the landmarks when promoting one chest on either current map',()=>{
  for(const layout of ['compact-flat-biome','compact-flat-biome-alt'] as const)for(let id=0;id<8;id++){
    const r=generateRegion(rules,id,31749,undefined,layout),indices=r.objects.map(o=>[o.kind,o.id,o.x,o.y,spawnKeys.get(o)]);
    const picked=r.objects.filter(o=>o.reward?.pairedSkill);
    expect(picked).toHaveLength(1);
    pairChestRewards(r.objects,rules.skills,r.seed,id);
    expect(r.objects.filter(o=>o.reward?.pairedSkill)).toEqual(picked);
    expect(r.objects.map(o=>[o.kind,o.id,o.x,o.y,spawnKeys.get(o)])).toEqual(indices);
  }
  expect(generateRegion(rules,0,415).objects.some(o=>o.reward?.pairedSkill)).toBe(false);
});

it('restores a claimed skill and consumed chest while accepting the existing save shape',()=>{
  const j=new Journey(catalog.data);j.home=new Legacy(catalog.book);j.home.intro=true;
  const g=start(j),region=structuredClone(g.r) satisfies Region;
  const {i}=interact(g,o=>o.kind==='chest'&&!!o.reward?.pairedSkill);
  expect(g.claimChest(1)).toBe(true);
  const s=check(JSON.parse(JSON.stringify(snapshot(j,g))),catalog);
  const q=resumeQuery(s),g2=new Expedition(worldFixture(fromQuery(catalog.f,q),region,q),region,'',revive(s,catalog));
  restore(g2,s.run!);
  expect(g2.cleared.has(i)).toBe(true);
  expect(equippedSkills(g2)).toEqual(equippedSkills(g));
  expect(g2.pendingChest).toBeUndefined();
});

it('warns before a substantial curse burst and lets the player get out of the marked area',()=>{
  const g=start(),a=g.arena;
  const {o}=interact(g,x=>x.kind==='chest'&&!!x.reward?.curse);
  const danger=a.hazards.find(h=>h.visual==='chest-curse')!;
  expect(danger.delay).toBe(curseDelay);
  expect(a.enemies.some(e=>e.spec.id.startsWith('chest-'))).toBe(true);
  a.enemies.length=0;
  const hp=a.p.hp;
  for(let n=0;n<Math.floor((curseDelay-.05)*60);n++)a.step(1/60,still);
  expect(a.p.hp).toBe(hp);
  for(let n=0;n<14;n++)a.step(1/60,still);
  expect(hp-a.p.hp).toBeGreaterThan(14);
  const safe=start(),arena=safe.arena;
  const other=interact(safe,x=>x.kind==='chest'&&!!x.reward?.curse);
  // Escape into a separate room before the burst; no level-wide damage.
  safe.setPosition(safe.r.start);
  expect(Math.abs(other.o.x-arena.p.cx)).toBeGreaterThan(100);
  arena.enemies.length=0;
  const before=arena.p.hp;
  for(let n=0;n<75;n++)arena.step(1/60,still);
  expect(arena.p.hp).toBe(before);
  expect(Math.abs(o.x-danger.box().x)).toBeLessThan(100);
});
