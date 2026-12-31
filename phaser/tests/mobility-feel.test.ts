import {describe,expect,it} from 'vitest';
import {DT} from '../src/core/clock';
import type {Action,ActorSpec,Fixture,Input} from '../src/core/types';
import {Tiles,type Body} from '../src/physics/tiles';
import {Player} from '../src/player/player';

const makeInput=(held:Action[]=[],pressed:Action[]=held):Input=>({held:new Set(held),pressed:new Set(pressed)});
const flat=new Tiles([...Array(8).fill('.'.repeat(48)),'#'.repeat(48)],32);
function actor(options:{native?:boolean;doubleJump?:boolean;airborne?:boolean;tiles?:Tiles}={}){
 const cues:string[]=[];
 const {native=false,doubleJump=true,airborne=false,tiles=flat}=options;
 const spec={x:256,y:airborne?100:228,w:18,h:28,hp:100,maxHp:100,face:1,ground:!airborne} as ActorSpec;
 const f={
  classInfo:{atk_speed:1,speed:1,dmg:1,combo:1},kit:['test','test'],weapons:{test:{id:'test',kind:'melee',style:'slash',startup:.10,active:.09,recovery:.18,combo:3,move:.7,tags:[]}},
  modifiers:{doubleJump},camera:[0,0],maxFall:900,gravity:1900,unit:10,
  movementProfile:native?undefined:'agile',
 } as unknown as Fixture;
 const p=new Player(f,spec,cue=>cues.push(cue));
 const step=(held:Action[]=[],pressed:Action[]=[])=>p.step(DT,makeInput(held,pressed),tiles,()=>{});
 return {p,step,cues};
}

describe('VORTEX platform mobility',()=>{
 it('changes direction and stops quickly without changing maximum run speed',()=>{
  const agile=actor(),native=actor({native:true});
  for(let i=0;i<8;i++){agile.step(['right']);native.step(['right'])}
  expect([agile.p.vx,native.p.vx]).toEqual([250,250]);
  for(let i=0;i<3;i++){agile.step(['left']);native.step(['left'])}
  expect(agile.p.vx).toBeLessThan(0);
  expect(native.p.vx).toBeGreaterThan(0);
  expect(agile.p.face).toBe(-1);
  for(let i=0;i<8;i++)agile.step(['left']);
  expect(agile.p.vx).toBe(-250);
  for(let i=0;i<3;i++)agile.step();
  expect(agile.p.vx).toBe(0);
 });
 it('makes a tapped jump substantial while a held jump still rises higher',()=>{
  const short=actor(),long=actor(),native=actor({native:true});
  const base=short.p.y,highest=(p:Player)=>p.y;
  short.step([],['jump']);long.step(['jump'],['jump']);native.step([],['jump']);
  let minShort=highest(short.p),minLong=highest(long.p),minNative=highest(native.p);
  for(let k=0;k<26;k++){
   short.step();long.step(['jump']);native.step();
   minShort=Math.min(minShort,highest(short.p));
   minLong=Math.min(minLong,highest(long.p));
   minNative=Math.min(minNative,highest(native.p));
  }
  expect(base-minShort).toBeGreaterThan(40);
  expect(minLong).toBeLessThan(minShort-30);
  expect(minNative).toBeGreaterThan(minShort+20);
  expect(short.p.jumps).toBe(1);
 });
 it('honors a released jump queued shortly before landing with double jump locked',()=>{
  const {p,step,cues}=actor({doubleJump:false,airborne:true});
  p.y=204;p.vy=420;
  step([],['jump']);
  expect(p.jumps).toBe(0);
  for(let i=0;i<9&&!p.jumps;i++)step();
  expect(p.jumps).toBe(1);
  expect(p.vy).toBeLessThan(-500);
  expect(p.airJump).toBe(0);
  expect(cues).toEqual(['land','jump']);
 });
 it('buffers a timed dodge in its original direction, preserving reach and class cooldown',()=>{
  const queued=actor(),native=actor({native:true});
  queued.p.rollCd=6*DT;
  queued.step(['left'],['dash']);
  for(let i=0;i<8&&!queued.p.rolls;i++)queued.step(['right']);
  expect(queued.p.rolls).toBe(1);
  expect(queued.p.face).toBe(-1);
  expect(queued.p.vx).toBe(-330);
  expect(queued.p.rollCd).toBeCloseTo(.55);
  const x=queued.p.x;native.step(['left'],['dash']);const old=native.p.x;
  for(let j=0;j<20;j++){queued.step();native.step()}
  expect(Math.abs((queued.p.x-x)-(native.p.x-old))).toBeLessThan(2);
  expect(queued.p.invuln).toBeCloseTo(native.p.invuln);
 });
 it('chains a single jump queued late in a dodge without reversing the dodge',()=>{
  const {p,step}=actor();
  step(['right'],['dash']);
  for(let i=0;i<14;i++)step(['left']);
  expect(p.roll).toBeGreaterThan(0);
  expect(p.face).toBe(1);
  step(['left'],['jump']);
  for(let i=0;i<7&&!p.jumps;i++)step(['left']);
  expect(p.roll).toBe(0);
  expect(p.jumps).toBe(1);
  expect(p.vy).toBeLessThan(-500);
  expect(p.face).toBe(-1);
 });
 it('nudges only a nearby ceiling lip, not a solid ceiling or a non-player body',()=>{
  const lip=new Tiles(['..........','..#.......','..........','..........','##########'],32);
  const probe=(x:number,cornerNudge?:number):Body=>({x,y:65,w:18,h:24,prevX:x,prevY:65,vx:0,vy:-600,ground:false,cornerNudge});
  const edge=probe(93,5),npc=probe(93),center=probe(68,5);
  for(const body of [edge,npc,center])lip.move(body,DT);
  expect([edge.x,edge.y,edge.vy,edge.hitCeiling]).toEqual([96,55,-600,false]);
  expect([npc.x,npc.y,npc.vy,npc.hitCeiling]).toEqual([93,64,0,true]);
  expect([center.x,center.y,center.vy,center.hitCeiling]).toEqual([68,64,0,true]);
 });
});

it('cancels queued commands on focus loss without stopping the current roll',()=>{
  const {p,step}=actor();
  step(['right'],['dash']);
  for(let i=0;i<14;i++)step();
  step([],['jump']);
  expect(p.jumpBuffer).toBeGreaterThan(0);
  p.attackBuffer=.1;p.dashBuffer=.1;p.healT=.3;p.stormCharge={slot:0,seconds:.5};
  const roll=p.roll;
  p.clearInputIntent();
  expect(p.roll).toBe(roll);
  expect([p.jumpBuffer,p.attackBuffer,p.dashBuffer,p.healT,p.stormCharge]).toEqual([0,0,0,0,null]);
  for(let i=0;i<14;i++)step();
  expect([p.jumps,p.rolls]).toEqual([0,1]);
});

it('retains a tap at dodge entry and aims the first attack from the exit stance',()=>{
  const {p,step}=actor();
  step(['right'],['dash','attack']);
  for(let i=0;i<24&&!p.attack;i++){
    expect(p.attacks).toBe(0);
    step(['left']);
  }
  expect(p.rolls).toBe(1);
  expect(p.attacks).toBe(1);
  expect(p.attack?.face).toBe(-1);
  expect(p.roll).toBe(0);
  for(let i=0;i<36;i++)step();
  expect(p.attacks).toBe(1);
});
