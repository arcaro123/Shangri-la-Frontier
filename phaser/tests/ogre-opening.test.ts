import {readFileSync} from 'node:fs';
import {expect,it} from 'vitest';
import {OgreController} from '../src/bosses/ogre';
import {bossPace} from '../src/bosses/progression';
import {Enemy} from '../src/enemies/enemy';
import type {Fixture} from '../src/core/types';

const f=JSON.parse(readFileSync('public/fixture/fixture.json','utf8')) as Fixture;
function trial(id:number){
  const spec=f.actors.find(a=>a.boss)!;
  const e=new Enemy({...spec,ground:true},f.seed),p={cx:e.cx+150};
  const waves:number[]=[],hits:number[]=[];
  const o=new OgreController(e,f,{hazard:()=>hits.push(o.time),wave:()=>waves.push(o.time),impact:()=>{}},bossPace(id));
  const tick=()=>o.tickScript(1/60,p,false);
  const until=(ok:()=>boolean)=>{for(let i=0;i<240&&!ok();i++)tick();expect(ok()).toBe(true)};
  return {e,p,o,waves,hits,tick,until};
}

it('commits to the first leap at the tell, emits the same two waves and only then exposes armor',()=>{
  const {e,p,o,waves,tick,until}=trial(0);
  o.begin('slam',p);tick();
  expect(o.tele).toBeGreaterThan(.7);
  expect(e.face).toBe(1);
  p.cx=e.cx-160;
  until(()=>e.state==='leap');
  expect(e.vx).toBeGreaterThan(0);
  e.ground=true;
  until(()=>e.state==='land_attack');
  expect(waves).toHaveLength(2);
  expect(o.exposed).toBeUndefined();
  until(()=>o.exposed!==undefined);
  expect(o.time-waves[0]).toBeGreaterThanOrEqual(.19);
  expect(o.exposed).toBeGreaterThan(.9);
  expect(e.armor).toBe(false);expect(e.vulnerability).toBeGreaterThan(e.spec.vulnerability);
  until(()=>e.state==='idle');
  expect(o.exposed).toBeUndefined();
  expect(e.vulnerability).toBe(e.spec.vulnerability);expect(e.armor).toBe(e.spec.armor);
});

it('does not retune the rematch leap or expose it after landing',()=>{
  const {e,p,o,waves,tick,until}=trial(7);
  o.begin('slam',p);tick();p.cx=e.cx-150;
  until(()=>e.state==='leap');
  expect(e.vx).toBeLessThan(0);e.ground=true;
  until(()=>e.state==='land_attack');
  expect(waves).toHaveLength(2);expect(o.exposed).toBeUndefined();
  until(()=>e.state==='idle');
  expect(o.exposed).toBeUndefined();expect(e.vulnerability).toBe(e.spec.vulnerability);
});

it('labels the existing charge opening without changing its multiplier or slide',()=>{
  const {e,p,o,tick,until}=trial(0);
  o.begin('charge',p);tick();until(()=>e.state==='charge');
  expect(e.vx).toBe(480);e.hitWall=1;
  until(()=>e.state==='dizzy');
  expect(e.vulnerability).toBe(1.6);expect(o.exposed).toBeGreaterThan(.9);
  until(()=>e.state==='idle');
  expect(o.exposed).toBeUndefined();expect(e.armor).toBe(e.spec.armor);
});
