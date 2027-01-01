import {readFileSync} from 'node:fs';
import {expect,it} from 'vitest';
import {bossPace} from '../src/bosses/progression';
import {Journey} from '../src/campaign/journey';
import type {Fixture,Input} from '../src/core/types';
import {Expedition,worldFixture} from '../src/world/expedition';
import {generateRegion} from '../src/world/generation';
import type {Rules} from '../src/world/generation/room';
import {compactLayout} from '../src/world/region';

const base:Fixture=JSON.parse(readFileSync('public/fixture/fixture.json','utf8'));
const rules:Rules=JSON.parse(readFileSync('public/fixture/world/rules.json','utf8'));
const idle:Input={held:new Set(),pressed:new Set()};
function enter(biome:number,kind:string,q='',variant:1|2=1){
  const r=generateRegion(rules,biome,31749,new Journey(rules.campaign),compactLayout(variant));
  const f=worldFixture(base,r,new URLSearchParams(q));
  const x=new Expedition({...f,actors:[]},r,'',undefined,true);
  const index=r.objects.findIndex(o=>o.kind==='boss'&&o.id===kind);
  expect(index).toBeGreaterThanOrEqual(0);
  const o=r.objects[index];
  x.setPosition([o.x-120,o.y]);
  x.step(1/60,idle);
  expect(x.encounter).toBe(index);
  return x.arena;
}

it('sets distinct cap and damage for both appearances of the Captain without mutating templates',()=>{
  const snapshot=structuredClone(base.bosses!.CapitaBoss);
  const first=enter(0,'CapitaBoss').ogre;
  const last=enter(7,'CapitaBoss').ogre;
  expect(first.e.hp).toBe(first.e.maxHp);
  expect(last.e.maxHp).toBeGreaterThan(first.e.maxHp*2);
  expect(last.e.spec.dmg).toBeGreaterThan(first.e.spec.dmg);
  const windup=(b:typeof first)=>{
    b.begin('swipe',b.e);b.tickScript(1/60,b.e);return b.tell;
  };
  expect(windup(first)).toBeGreaterThan(windup(last));
  expect(base.bosses!.CapitaBoss).toEqual(snapshot);
});

it.each([1,2] as const)('leaves a separate warning for pillars on layout %s instead of stacking them on the slam',variant=>{
  const a=enter(4,'GolemBoss','',variant),b=a.director!;
  b.begin('slam');
  for(let i=0;i<80&&!b.swing;i++)b.tickScript(1/60);
  expect(b.swing).toBeGreaterThan(0);
  expect(a.shots.filter(s=>s.active&&s.kind==='wave')).toHaveLength(0);
  expect(a.hazards.length).toBeGreaterThan(1);
  expect(a.hazards.every(h=>h.visual==='fault')).toBe(true);
  expect(a.hazards.at(-1)!.delay).toBeGreaterThan(a.hazards[0].delay!);
  b.e.hp=b.e.maxHp*.2;b.script=null;b.swing=0;b.tele=0;b.special.cool=0;
  b.special.tick(b,1/60);
  expect(b.special.warning).toBeGreaterThan(1.16);
  expect(b.special.zones.length).toBeGreaterThan(0);
});

it('preserves selected trial health scaling and only chains later campaign attacks by default',()=>{
  expect(enter(4,'GolemBoss','prova=1').director!.e.maxHp)
    .toBeCloseTo(enter(4,'GolemBoss').director!.e.maxHp*base.difficultyRules!.trialHealth[1]);
  const paces=Array.from({length:8},(_,i)=>bossPace(i));
  for(let i=1;i<paces.length;i++){
    expect(paces[i].warning).toBeLessThan(paces[i-1].warning);
    expect(paces[i].recovery).toBeLessThan(paces[i-1].recovery);
  }
  expect(paces.map(p=>p.chain)).toEqual([false,false,false,false,false,true,true,true]);
});
