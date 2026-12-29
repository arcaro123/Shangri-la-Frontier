import {readFileSync} from 'node:fs';
import {expect,it} from 'vitest';
import {addGuardianArms,guardianArms,guardianArt} from '../src/weapons/guardian-arms';
import {Expedition,worldFixture} from '../src/world/expedition';
import {generateRegion} from '../src/world/generation';
import type {Input} from '../src/core/types';
import {Journey} from '../src/campaign/journey';
import {Legacy} from '../src/narrative/history';
import {check,restore,revive,snapshot,resumeQuery} from '../src/saves/snapshot';
import {blueprint,chestWeapon,guardianLoot,guardianVictories,unlockPrice} from '../src/progression/armory';
import {finishedDamage,finishedRecovery,GUARDIAN_UPGRADE_FINISH} from '../src/weapons/gear';
import {fromQuery} from '../src/classes/loadout';
const read=(key:string)=>JSON.parse(readFileSync('public/fixture/'+key+'.json','utf8'));
const f=addGuardianArms(read('fixture')),rules=read('world/rules'),book=read('home/home');
const idle:Input={held:new Set(),pressed:new Set()};
it('every guardian drops a unique illustrated trial weapon, once, and survives save and swap',()=>{
 const ids=new Set<string>(),art=new Set<string>();
 const c={f,book,data:rules.campaign};
 for(let biome=0;biome<8;biome++){
  const j=new Journey(rules.campaign);j.home=new Legacy(book);j.home.intro=true;
  const r=generateRegion(rules,biome,415,j,'compact-flat-biome'),q=new URLSearchParams();
  const g=new Expedition(worldFixture(f,r,q),r,'',j);
  for(const [i,o] of r.objects.filter(v=>v.kind==='boss').entries()){
   const d=guardianArms.find(v=>v.biome===biome&&v.ordinal===i)!;
   expect(d.boss).toBe(o.id);g.setPosition([o.x,o.y]);g.arena.p.invuln=40;g.step(1/60,idle);
   expect(g.active?.id).toBe(o.id);
   const e=(g.arena.director??g.arena.guardian)!.e;e.hp=0;e.enter('dead',0);
   g.step(1/60,idle);g.step(1/60,idle);
   expect(g.weaponLoot.drops).toHaveLength(i+1);
   const found=g.weaponLoot.drops.at(-1)!;
   expect(found.gear.id).toBe(d.id);expect(found.gear.finish).toBeUndefined();
   expect(guardianVictories(j.home,d.id)).toBe(1);
   expect(j.home.unlocked).not.toContain(d.id);
   expect(Array.from({length:20},(_,x)=>chestWeapon(g.f,j.home,d.id,415,biome,x,320))).not.toContain(d.id);
   expect(blueprint(j.home,g.f,d.id,unlockPrice(d.id)-1).spent).toBe(0);
   ids.add(d.id);art.add(guardianArt('weapon_'+d.id)!);
  }
  const s=check(JSON.parse(JSON.stringify(snapshot(j,g))),c),j2=revive(s,c);
  const h=new Expedition(worldFixture(f,r,q),r,'',j2);restore(h,s.run!);
  expect(h.weaponLoot.drops).toEqual(g.weaponLoot.drops);
  const last=h.weaponLoot.drops.at(-1)!,id=last.gear.id;
  h.setPosition([last.x,last.y]);expect(h.use()).toBe(true);
  expect(h.weaponLoot.exchange(0)).toBe(true);expect(h.arena.p.kit[0]).toBe(id);
  expect(j2.home!.unlocked).not.toContain(id);
  const equipped=check(snapshot(j2,h),c);
  expect(equipped.gear![0].id).toBe(id);
  const next=revive(equipped,c),q2=resumeQuery(equipped);
  const r2=generateRegion(rules,biome,415,next,'compact-flat-biome');
  const replay=new Expedition(worldFixture(fromQuery(f,q2),r2,q2),r2,'',next);
  restore(replay,equipped.run!);
  expect(replay.arena.p.kit[0]).toBe(id);
  expect(next.home!.unlocked).not.toContain(id);
  const price=unlockPrice(id);
  expect(blueprint(next.home!,f,id,price)).toEqual({spent:price,error:''});
  expect(next.home!.unlocked).toContain(id);
 }
 expect(ids.size).toBe(9);expect(art.size).toBe(9);
});


it('replays a guardian for a permanent-pool roll rather than another locked trial weapon',()=>{
 const j=new Journey(rules.campaign),h=j.home=new Legacy(book),c={f,book,data:rules.campaign};
 const target='dent_ogre',other='buf_fornal';
 const r=generateRegion(rules,0,415,j,'compact-flat-biome'),q=new URLSearchParams();
 expect(blueprint(h,f,target,10000).error).toMatch(/derrotar el guardià/);
 function defeat(){
  const replay=generateRegion(rules,0,r.seed,j,'compact-flat-biome');
  const g=new Expedition(worldFixture(f,replay,q),replay,'',j);
  const o=g.r.objects.find(o=>o.kind==='boss')!;
  g.setPosition([o.x,o.y]);g.arena.p.invuln=40;g.step(1/60,idle);
  expect(g.active?.id).toBe(o.id);
  const e=(g.arena.director??g.arena.guardian)!.e;e.hp=0;e.enter('dead',0);
  g.step(1/60,idle);g.step(1/60,idle);
  expect(g.weaponLoot.drops).toHaveLength(1);
  return g.weaponLoot.drops[0].gear;
 }
 expect(defeat().id).toBe(target);
 const second=defeat();
 expect(second.id).not.toBe(target);expect(h.unlocked).toContain(second.id);
 expect(second.finish).toBe(GUARDIAN_UPGRADE_FINISH);
 expect(finishedDamage(100,second)).toBe(110);
 expect(finishedRecovery(1,second)).toBe(.96);
 expect(guardianVictories(h,target)).toBe(2);
 expect(guardianLoot(f,h,other,r.seed).item?.id).toBe(other);
 expect(blueprint(h,f,other,10000).spent).toBeGreaterThan(0);
 expect(blueprint(h,f,target,10000).spent).toBeGreaterThan(0);
 const rolls=new Set(Array.from({length:80},()=>guardianLoot(f,h,target,r.seed).item!.id));
 expect(rolls.has(target)).toBe(true);
 expect(rolls.has(other)).toBe(true);
 const old=snapshot(j);delete old.home.guardianVictories;
 const legacy=revive(check(old,c),c).home!;
 expect(legacy.unlocked).toEqual(h.unlocked);
 expect(guardianLoot(f,legacy,target,r.seed).first).toBe(false);
});
