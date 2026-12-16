import {readFileSync} from 'node:fs';
import {describe,it,expect} from 'vitest';
import {Enemy} from '../src/enemies/enemy';
import {OgreController,Pattern} from '../src/bosses/ogre';
import type {ActorSpec,Fixture} from '../src/core/types';
const f=JSON.parse(readFileSync('phaser-audit/fixture.json','utf8')) as Fixture;
type Step={wall:number;ground:boolean;state:string;tele:number;vx:number;vy:number;armor:boolean;vulnerability:number;done:boolean;hazards:number;waves:number};
type Trace={kind:Pattern;initial:Partial<ActorSpec>;playerCx:number;steps:Step[]};
const traces=JSON.parse(readFileSync('phaser-audit/ogre-traces.json','utf8')) as Trace[];
describe('native Ogre scripts',()=>{
 it('matches installed generator states, tell durations, vulnerability and emissions',()=>{
  expect(traces.length).toBe(6);
  for(const trace of traces){
   const b=new Enemy({...f.actors.find(e=>e.boss)!,...trace.initial});
   let hazards=0,waves=0;
   const o=new OgreController(b,f,{hazard:()=>{hazards++},wave:()=>{waves++},impact:()=>{}});
   const p={cx:trace.playerCx};o.begin(trace.kind,p);
   for(const [i,s] of trace.steps.entries()){
    const label=trace.kind+':'+trace.initial.hp+':'+i;b.hitWall=s.wall;b.ground=s.ground;hazards=waves=0;
    o.tickScript(1/60,p,false);
    expect(b.state,label).toBe(s.state);expect(o.tele,label).toBeCloseTo(s.tele,7);
    expect(b.vx,label).toBeCloseTo(s.vx,7);expect(b.vy,label).toBeCloseTo(s.vy,7);
    expect(b.armor,label).toBe(s.armor);expect(b.vulnerability,label).toBeCloseTo(s.vulnerability,7);
    expect(o.script===null,label).toBe(s.done);expect(hazards,label).toBe(s.hazards);expect(waves,label).toBe(s.waves);
   }
  }
 });
 it('keeps at least 64 px safe gap in phase formations',()=>{
  const e=new Enemy({...f.actors.find(e=>e.boss)!,arena:[0,640]});
  const o=new OgreController(e,f,{hazard:()=>{},wave:()=>{},impact:()=>{}});
  for(let px=48;px<=592;px+=8)for(const chain of [0,1])for(const cycle of [0,1]){
    const z=o.zonePositions(px,chain,cycle).sort((a,b)=>a-b);
    expect(z.length*68).toBeLessThanOrEqual(.62*(640-96));
    if(z.length)expect(Math.max(z[0]-34-48,592-z[z.length-1]-34,...z.slice(1).map((x,i)=>x-z[i]-68))).toBeGreaterThanOrEqual(64);
  }
 });
});
