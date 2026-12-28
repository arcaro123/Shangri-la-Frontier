import {readFileSync} from 'node:fs';
import {expect,it} from 'vitest';
import {addGuardianArms,guardianArms,guardianArt} from '../src/weapons/guardian-arms';
import {Expedition,worldFixture} from '../src/world/expedition';
import {generateRegion} from '../src/world/generation';
import type {Input} from '../src/core/types';
import {Journey} from '../src/campaign/journey';
import {Legacy} from '../src/narrative/history';
import {check,restore,revive,snapshot} from '../src/saves/snapshot';
const read=(key:string)=>JSON.parse(readFileSync('public/fixture/'+key+'.json','utf8'));
const f=addGuardianArms(read('fixture')),rules=read('world/rules'),book=read('home/home');
const idle:Input={held:new Set(),pressed:new Set()};
it('every guardian drops a unique illustrated, rolled weapon, once, and survives save and swap',()=>{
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
   expect(found.gear.id).toBe(d.id);expect(found.gear.finish).toBeDefined();
   expect(j.home.unlocked).toContain(d.id);ids.add(d.id);art.add(guardianArt('weapon_'+d.id)!);
  }
  const s=check(JSON.parse(JSON.stringify(snapshot(j,g))),c),j2=revive(s,c);
  const h=new Expedition(worldFixture(f,r,q),r,'',j2);restore(h,s.run!);
  expect(h.weaponLoot.drops).toEqual(g.weaponLoot.drops);
  const last=h.weaponLoot.drops.at(-1)!,id=last.gear.id;
  h.setPosition([last.x,last.y]);expect(h.use()).toBe(true);
  expect(h.weaponLoot.exchange(0)).toBe(true);expect(h.arena.p.kit[0]).toBe(id);
  expect(check(snapshot(j2,h),c).gear![0].id).toBe(id);
 }
 expect(ids.size).toBe(9);expect(art.size).toBe(9);
});
