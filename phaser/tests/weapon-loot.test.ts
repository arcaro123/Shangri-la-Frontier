import {readFileSync} from 'node:fs';
import {expect,it} from 'vitest';
import {Journey} from '../src/campaign/journey';
import {Legacy} from '../src/narrative/history';
import {prepareAttack} from '../src/combat/prepare';
import {check,restore,revive,snapshot} from '../src/saves/snapshot';
import {gearAt,fromChest,finishedDamage,finishedRecovery,finishes,GUARDIAN_UPGRADE_FINISH} from '../src/weapons/gear';
import {Expedition,worldFixture} from '../src/world/expedition';
import {generateRegion} from '../src/world/generation';
import type {Region} from '../src/world/region';

const read=(path:string)=>JSON.parse(readFileSync('public/fixture/'+path+'.json','utf8'));
const rules=read('world/rules'),catalog={f:read('fixture'),data:rules.campaign,book:read('home/home')};
function start(j?:Journey,old?:Region){
  const r=old??generateRegion(rules,0,415,undefined,'compact');
  const g=new Expedition(worldFixture(catalog.f,r,new URLSearchParams()),r,'',j);
  return g;
}

it('throws a chest weapon into reach without silently equipping it, then swaps and swaps back',()=>{
  const g=start(),p=g.arena.p,kit=p.kit.slice();
  const i=g.r.objects.findIndex(o=>o.kind==='chest'&&o.reward?.kind==='weapon'&&!kit.includes(o.reward.id!));
  const chest=g.r.objects[i];expect(chest).toBeDefined();
  const upgraded={id:kit[1],q:2,mods:[],finish:3};
  g.f.modifiers={gear:[gearAt(g.f,kit,0),upgraded]};
  g.setPosition([chest.x,chest.y]);
  expect(g.use()).toBe(true);
  expect(g.cleared.has(i)).toBe(true);
  expect(p.kit).toEqual(kit);
  expect(g.weaponLoot.selected).toBeUndefined();
  const [drop]=g.weaponLoot.drops,landed=[drop.x,drop.y] as [number,number],offered={...drop.gear};
  expect(drop?.gear.id).toBe(chest.reward!.id);
  expect(g.weaponLoot.visual(drop).y).toBeLessThan(drop.y);
  g.setPosition(landed);expect(g.use()).toBe(true);
  expect(g.weaponLoot.selected).toBe(drop);
  g.weaponLoot.cancel();
  expect(p.kit).toEqual(kit);expect(drop.gear).toEqual(offered);
  expect(g.use()).toBe(true);expect(g.weaponLoot.exchange(1)).toBe(true);
  expect(p.kit).toEqual([kit[0],offered.id]);
  expect(drop.gear).toEqual(upgraded);
  expect([drop.x,drop.y]).toEqual(landed);
  expect(gearAt(g.f,p.kit,1)).toEqual(offered);
  expect(g.use()).toBe(true);expect(g.weaponLoot.exchange(1)).toBe(true);
  expect(p.kit).toEqual(kit);
  expect(gearAt(g.f,p.kit,1)).toEqual(upgraded);
  expect(g.weaponLoot.drops).toHaveLength(1);
  expect(drop.gear).toEqual(offered);
});

it('rolls bounded repeatable copies and applies the displayed base stats in combat',()=>{
  const id='espasa',base=catalog.f.weapons[id];
  const items=Array.from({length:120},(_,i)=>fromChest(id,1731,0,i*32,96));
  expect(new Set(items.map(item=>item.finish))).toEqual(new Set(finishes.flatMap((_,i)=>i===GUARDIAN_UPGRADE_FINISH?[]:[i])));
  for(const [i,item] of items.entries())expect(item).toEqual(fromChest(id,1731,0,i*32,96));
  const g=start(),p=g.arena.p;
  for(const finish of items.map(i=>i.finish)){
    const item={id,q:0,mods:[],finish};
    p.kit[0]=id;g.f.modifiers={gear:[item]};
    const attack=prepareAttack(p,base,0,0,null);
    expect(attack.weapon.dmg).toBeCloseTo(finishedDamage(base.dmg,item));
    expect(attack.weapon.recovery).toBeCloseTo(finishedRecovery(base.recovery,item));
  }
  expect(base).toEqual(catalog.f.weapons[id]);
});

it('restores a dropped and equipped copy with exact finishes, preserving opened chest state',()=>{
  const j=new Journey(catalog.data);j.home=new Legacy(catalog.book);j.home.intro=true;
  const g=start(j),p=g.arena.p;
  const original=structuredClone(g.r);
  const i=g.r.objects.findIndex(o=>o.kind==='chest'&&o.reward?.kind==='weapon'&&!p.kit.includes(o.reward.id!));
  const chest=g.r.objects[i];
  g.setPosition([chest.x,chest.y]);expect(g.use()).toBe(true);
  const d=g.weaponLoot.drops[0];
  g.setPosition([d.x,d.y]);expect(g.use()).toBe(true);expect(g.weaponLoot.exchange(0)).toBe(true);
  const s=check(JSON.parse(JSON.stringify(snapshot(j,g))),catalog);
  expect(s.gear?.[0]).toEqual(gearAt(g.f,p.kit,0));
  const j2=revive(s,catalog),q=new URLSearchParams();
  const g2=new Expedition({...worldFixture(catalog.f,original,q),kit:[...s.run!.kit]},original,'',j2);
  restore(g2,s.run!);
  expect(g2.cleared.has(i)).toBe(true);
  expect(g2.weaponLoot.drops).toEqual(g.weaponLoot.drops);
  expect(gearAt(g2.f,g2.arena.p.kit,0)).toEqual(gearAt(g.f,p.kit,0));
  const malformed=structuredClone(s);
  malformed.run!.weaponsOnGround![0].gear.finish=finishes.length;
  expect(()=>check(malformed,catalog)).toThrow();
});

it('restores dynamically unlocked ambush chest before applying its opened state',()=>{
  const j=new Journey(catalog.data);j.home=new Legacy(catalog.book);j.home.intro=true;
  const g=start(j),original=structuredClone(g.r),a=g.r.objects.findIndex(o=>o.kind==='ambush'&&o.reward);
  expect(a).toBeGreaterThanOrEqual(0);
  g.cleared.add(a);g.addAmbushChest(a);
  const i=g.r.objects.length-1;g.cleared.add(i);
  const s=check(JSON.parse(JSON.stringify(snapshot(j,g))),catalog);
  const g2=start(revive(s,catalog),original);restore(g2,s.run!);
  expect(g2.r.objects[i]).toEqual(g.r.objects[i]);
  expect(g2.cleared.has(i)).toBe(true);
});

it('offers a matching family in its existing slot without duplicating ammo/weapon IDs',()=>{
  const g=start(),id=g.arena.p.kit[1];
  g.weaponLoot.spawn({kind:'chest',x:g.r.start[0],y:g.r.start[1]},id);
  const [drop]=g.weaponLoot.drops;
  g.setPosition([drop.x,drop.y]);expect(g.use()).toBe(true);
  expect(g.weaponLoot.exchange(0)).toBe(false);
  expect(g.weaponLoot.exchange(1)).toBe(true);
});
