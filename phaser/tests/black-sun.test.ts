import {readFileSync} from 'node:fs';
import {expect,it} from 'vitest';
import type {Action,Fixture,Input} from '../src/core/types';
import {Journey} from '../src/campaign/journey';
import {Legacy,type Book} from '../src/narrative/history';
import {check,restore,revive,snapshot} from '../src/saves/snapshot';
import {Arena} from '../src/world/arena';
import {Expedition,worldFixture} from '../src/world/expedition';
import {generateRegion} from '../src/world/generation';
import type {Rules} from '../src/world/generation/room';
import {addBlackSun,blackSunArt,blackSunId} from '../src/weapons/black-sun';

const data=<T>(path:string):T=>JSON.parse(readFileSync('public/fixture/'+path,'utf8'));
const base=addBlackSun(data<Fixture>('fixture.json'));
const rules=data<Rules>('world/rules.json');
const book=data<Book>('home/home.json');
const query=new URLSearchParams({classe:'mag'});
const cast:Input={held:new Set<Action>(['attack']),pressed:new Set()};
const idle:Input={held:new Set(),pressed:new Set()};
const dash:Input={held:new Set(),pressed:new Set<Action>(['dash'])};
const dt=1/60;

function fixtureFor(j:Journey,id:number){
  const level=generateRegion(rules,id,31749,j);
  const f=worldFixture(base,level,query);
  return {level,f:{...f,kit:[blackSunId,'espasa'] as [string,string],actors:[],classInfo:{...f.classInfo,atk_speed:1.75,ammo_cap:1.75,ammo_regen:2.5}}};
}

it('does not shorten the channel or add charges through the mage class, and never regenerates the two shots',()=>{
  const j=new Journey(rules.campaign),{f}=fixtureFor(j,0),a=new Arena(f);
  expect(a.p.ammoMax(blackSunId)).toBe(2);
  for(let i=0;i<190;i++)a.step(dt,cast);
  expect(a.shotsFired).toBe(0);
  expect(a.p.ammo[blackSunId]).toBe(2);
  for(let i=0;i<10;i++)a.step(dt,cast);
  expect(a.shotsFired).toBe(1);
  expect(a.shots.find(s=>s.wid===blackSunId)).toMatchObject({kind:'black_sun',explode:198});
  expect(a.shots.find(s=>s.wid===blackSunId)!.dmg).toBeGreaterThan(300);
  for(let i=0;i<1200;i++)a.step(dt,cast);
  expect(a.shotsFired).toBe(2);
  expect(a.p.ammo[blackSunId]).toBe(0);
  a.p.kit[0]='daga';
  for(let i=0;i<60;i++)a.step(dt,idle);
  a.p.kit[0]=blackSunId;
  for(let i=0;i<240;i++)a.step(dt,cast);
  expect(a.shotsFired).toBe(2);
  expect(blackSunArt('hud-weapon_'+blackSunId)).toMatch(/^data:image\/svg/);
});

it('cancellation costs nothing, and spent uses survive campfire retry, biome transition and save/load',()=>{
  const j=new Journey(rules.campaign);j.home=new Legacy(book);j.home.unlocked.push(blackSunId);
  const {f,level}=fixtureFor(j,0),g=new Expedition(f,level,'',j);
  for(let i=0;i<70;i++)g.step(dt,cast);
  g.step(dt,dash);
  for(let i=0;i<45;i++)g.step(dt,idle);
  expect(g.arena.p.ammo[blackSunId]).toBe(2);
  for(let i=0;i<200;i++)g.step(dt,cast);
  expect(j.blackSunAmmo).toBe(1);
  g.retry();
  expect(g.arena.p.ammo[blackSunId]).toBe(1);
  const next=fixtureFor(j,3),levelTwo=new Expedition(next.f,next.level,'0',j);
  expect(levelTwo.arena.p.ammo[blackSunId]).toBe(1);
  const catalog={f:base,book,data:rules.campaign};
  const save=check(snapshot(j,levelTwo),catalog);
  expect(save.blackSunAmmo).toBe(1);
  const restored=revive(save,catalog),other=fixtureFor(restored,3);
  const target=new Expedition(other.f,other.level,'0',restored);
  restore(target,save.run!);
  expect(target.arena.p.ammo[blackSunId]).toBe(1);
  restored.reset();
  expect(restored.blackSunAmmo).toBeUndefined();
});
