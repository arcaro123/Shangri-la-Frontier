import {expect,it} from 'vitest';
import {bossAttackClips,bossKeyDrawing,bossTick,type BossFrameInput} from '../src/animations/boss-frames';
import {jointWarp} from '../src/rendering/boss-cels';
import {bossMesh} from "../src/animations/boss-rig";
import {paintBossPixels} from "../src/rendering/boss-pixels";
import {finalBosses} from '../src/bosses/final';

const original:BossFrameInput={kind:'dragon',time:4,age:1,vx:0,vy:0,ground:true,dead:false,
  action:null,tele:0,tell:0,swing:0,recoverUntil:0,phaseChange:0,script:false,flash:0};

it('uses exactly eight cel ticks per simulation second at any screen refresh rate',()=>{
  const keys=(renderHz:number)=>[...new Set(Array.from({length:renderHz},(_,i)=>bossTick(i/renderHz)))];
  expect(keys(60)).toEqual([0,1,2,3,4,5,6,7]);
  expect(keys(144)).toEqual(keys(60));
  expect(bossTick(.125)).toBe(1);
});

it.each(['dragon','king'] as const)('has authored anticipations and actions for every %s attack',kind=>{
  const id=kind==='dragon'?'DragonBoss':'KingBoss';
  const actions=Object.keys(finalBosses[id].actions);
  expect([...bossAttackClips[kind]].sort()).toEqual(actions.sort());
  const seen=new Set<string>();
  for(const action of actions){
    const prep=bossKeyDrawing({...original,kind,action,tele:.18,tell:.7});
    const movement=action==='leap'?'rise':action==='dive'?'plunge':action==='combo'?'strike':action==='breath'?'breath':'cast';
    const hit=bossKeyDrawing({...original,kind,action,motion:{kind:movement,start:3.88,duration:.40,accent:0}});
    expect(Object.keys(prep.pose).length).toBeGreaterThan(4);
    expect(hit.pose).not.toEqual(prep.pose);
    seen.add(JSON.stringify(hit.pose));
  }
  expect(seen.size).toBe(actions.length);
});

it('draws distinct locomotion and death cels without moving the base sprite pivot',()=>{
  for(const kind of ['dragon','king'] as const){
    const idle=bossKeyDrawing({...original,kind});
    const walk=bossKeyDrawing({...original,kind,time:4.25,vx:125});
    const death=bossKeyDrawing({...original,kind,dead:true,age:1});
    expect([idle.id,walk.id,death.id]).toEqual(['idle','travel','death']);
    expect(death.pose).not.toEqual(walk.pose);
    expect(jointWarp(kind,walk.pose,72,143)).toEqual([72,143]);
  }
  const dragon=jointWarp('dragon',{head:[10,-9]},110,63);
  expect(dragon).toEqual([120,54]);
  expect(jointWarp('dragon',{head:[10,-9]},30,92)).toEqual([30,92]);
  expect(jointWarp('king',{claw:[15,0]},105,77)).toEqual([120,77]);
  expect(jointWarp('king',{claw:[15,0]},33,36)).toEqual([33,36]);
});

it.each(['dragon','king'] as const)('retains the %s silhouette: no folded triangles or transparent cuts on the atlas grid',kind=>{
  const w=144,h=kind==='dragon'?120:144,pad=64,span=272;
  const source=new Uint8ClampedArray(w*h*4).fill(255);
  const target=new Uint8ClampedArray(span*span*4);
  const stable=bossMesh(kind,{},0);
  expect(paintBossPixels(source,w,h,target,span,pad,stable)).toBe(pad+h-1);
  expect(target.filter((a,i)=>i%4===3&&a===255)).toHaveLength(w*h);
  const actions=bossAttackClips[kind];
  for(const action of actions)for(const kindOfBeat of ['strike','breath','cast','plunge','impact'] as const){
    const c=bossKeyDrawing({...original,kind,action,motion:{kind:kindOfBeat,start:3.88,duration:.4,accent:1}});
    const mesh=bossMesh(kind,c.pose,c.tilt);
    for(const [a,b,c] of mesh.grid.faces){
      const [[x,y],[u,v],[p,q]]=[mesh.posed[a],mesh.posed[b],mesh.posed[c]];
      const area=((u-x)*(q-y)-(v-y)*(p-x))/144;
      expect(area).toBeGreaterThan(.35);
      expect(area).toBeLessThan(1.95);
    }
    paintBossPixels(source,w,h,target,span,pad,mesh);
    // Every interior sample along any row of the warped sprite core stays
    // opaque, including pixels on subdividing edges.
    for(let y=pad+32;y<pad+h-32;y++)for(let x=pad+35;x<pad+w-35;x++)
      if(target[(y*span+x)*4+3]!==255)throw new Error('Transparent cut inside '+kind+':'+action);
  }
});
