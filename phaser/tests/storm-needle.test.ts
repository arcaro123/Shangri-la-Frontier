import {readFileSync} from 'node:fs';
import {expect,it} from 'vitest';
import {createAttack,attackDamage} from '../src/combat/attack';
import {fireWeapon,stepProjectiles} from '../src/combat/projectiles';
import {Arena} from '../src/world/arena';
import {addStormNeedle,boostStormNeedle,stormNeedleId} from '../src/weapons/storm-needle';
import {blueprint,chestWeapon,lootPool} from '../src/progression/armory';
import {initialWeapons,type Legacy} from '../src/narrative/history';
import type {Action,Fixture} from '../src/core/types';

const existing=JSON.parse(readFileSync('public/fixture/fixture.json','utf8')) as Fixture;
const f=addStormNeedle(existing);
const step=1/60;
function field(slot:0|1=0){
  const grid=existing.grid.map((r,y)=>r.split('').map((_,x)=>y>=9||x===0?'#':'.').join(''));
  const kit:[string,string]=slot===0?[stormNeedleId,'espasa']:['espasa',stormNeedleId];
  const a=new Arena({...f,grid,kit,classInfo:{...f.classInfo,dmg:1,spell:1,atk_speed:1}});
  a.enemies.splice(0);
  return a;
}
function tick(a:Arena,held:Action[]=[],pressed:Action[]=[],n=1){
  for(let i=0;i<n;i++)a.step(step,{held:new Set(held),pressed:new Set(i===0?pressed:[])});
}
it('charges without firing and releases exactly one fast or charged projectile',()=>{
  const a=field();
  tick(a,['attack'],['attack'],3);
  expect(a.shotsFired).toBe(0);
  tick(a,[],[],5);
  expect(a.shotsFired).toBe(1);
  expect(a.shots[0]).toMatchObject({kind:'storm_needle',dmg:16,vx:760,pierce:false});
  tick(a,[],[],25);
  tick(a,['attack'],['attack'],100);
  expect(a.shotsFired).toBe(1);
  expect(a.p.stormCharge?.seconds).toBeCloseTo(.9);
  tick(a,[],[],10);
  expect(a.shotsFired).toBe(2);
  expect(a.shots[0]).toMatchObject({kind:'storm_lance',dmg:68,vx:980,pierce:true});
  expect(f.weapons[stormNeedleId].dmg).toBe(16);
});
it('supports a very quick tap in the second slot and can repeat after short recovery',()=>{
  const a=field(1);
  tick(a,[],['attack2'],5);
  expect(a.shotsFired).toBe(1);
  tick(a,[],[],17);
  tick(a,[],['attack2'],5);
  expect(a.shotsFired).toBe(2);
});
it('cancels charge on dodge, damage or input loss without casting unexpectedly',()=>{
  for(const stop of [
    (a:Arena)=>tick(a,['attack','dash'],['dash']),
    (a:Arena)=>a.p.damage(10,0),
    (a:Arena)=>a.p.cancelStormCharge()
  ]){
    const a=field();
    tick(a,['attack'],['attack'],65);
    stop(a);
    tick(a,[],[],12);
    expect(a.p.stormCharge).toBeNull();
    expect(a.shotsFired).toBe(0);
  }
});
it('lets the charged shot pierce its first three enemies without stacking damage',()=>{
  const a=field(),p=a.p;
  for(let i=0;i<4;i++){
    const e=new Arena(f).enemies[1];
    e.spec.armor=false;e.spec.vulnerability=1;
    Object.assign(e,{x:p.cx+49+i*26,y:p.cy-16,w:18,h:30,hp:500,maxHp:500});
    a.enemies.push(e);
  }
  const attack=createAttack(f.weapons[stormNeedleId],0,1);
  boostStormNeedle(attack);
  fireWeapon(a,attack,attackDamage(attack,1,1));
  for(let i=0;i<15;i++)stepProjectiles(a,step);
  expect(a.shots[0].hits.size).toBe(3);
  expect(a.shots[0].active).toBe(false);
  expect(a.enemies[3].hp).toBe(500);
  expect(a.contacts).toBe(3);
});
it('includes the weapon in free play and behind a repeat-safe campaign blueprint',()=>{
  const home={unlocked:[...initialWeapons]} as Legacy;
  expect(existing.weapons[stormNeedleId]).toBeUndefined();
  expect(lootPool(f)).toContain(stormNeedleId);
  expect(lootPool(f,home)).not.toContain(stormNeedleId);
  expect(blueprint(home,f,stormNeedleId,129).spent).toBe(0);
  expect(blueprint(home,f,stormNeedleId,130).spent).toBe(130);
  expect(blueprint(home,f,stormNeedleId,130).spent).toBe(0);
  expect(chestWeapon(f,home,stormNeedleId,344,0,320,500)).toBe(stormNeedleId);
});
