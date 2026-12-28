import {expect,it} from 'vitest';
import {bossKeyDrawing,bossTick,type BossFrameInput} from '../src/animations/boss-frames';
import {bossContactY,bossMesh} from '../src/animations/boss-rig';
import {BossRootFlow,bossRootTarget,rotateBossPoint,rotatedBossFoot} from '../src/animations/boss-render-motion';
import {paintBossPixels} from '../src/rendering/boss-pixels';

const base={sheet:'dragon',time:4,face:1,vx:0,vy:0,ground:true,flying:false,
  tele:0,tell:0,swing:0,dead:false,state:'idle',actionAge:1};

it('interpolates rigid root motion across renders without interpolating the inked frame',()=>{
  const move={kind:'strike',start:4,duration:.24,accent:0} as const;
  const flow=new BossRootFlow(),positions=[];
  for(const time of [4.015,4.031,4.047,4.064,4.080,4.096]){
    expect(bossTick(time)).toBe(32);
    positions.push(flow.sample(bossRootTarget({...base,time,motion:move}),.016));
  }
  expect(positions.map(v=>v.x)).toEqual([...positions].map(v=>v.x).sort((a,b)=>a-b));
  expect(positions[0].x).toBeGreaterThan(0);
  expect(positions.at(-1)!.x).toBeGreaterThan(5);
  const a=rotateBossPoint([13,26],-1,12),b=rotateBossPoint([-9,3],-1,12);
  expect(Math.hypot(a[0]-b[0],a[1]-b[1])).toBeCloseTo(Math.hypot(22,23),9);
});

it('keeps mirrored contact transforms and resets exactly at both release sockets',()=>{
  for(const direction of [-1,1]){
    const flow=new BossRootFlow();
    const aim={...base,face:direction,time:4.15,tele:.32,tell:.9};
    expect(flow.sample(bossRootTarget(aim),.050).x*direction).toBeLessThan(0);
    expect(flow.sample(bossRootTarget(aim),.016,true)).toEqual({x:0,y:0,angle:0});
    expect(rotateBossPoint([31,-40],direction,0)).toEqual([direction*31,-40]);
  }
});

it('uses opaque columns to keep the feet on the floor while a held cel rotates',()=>{
  const w=144,h=120,pad=64,span=w+pad*2,feet=new Int16Array(span);
  const raw=new Uint8ClampedArray(w*h*4),out=new Uint8ClampedArray(span*(h+pad*2)*4);
  // A tiny diagnostic shape with two staggered feet and a translucent halo.
  const alpha=(x:number,y:number,n:number)=>raw[(x+y*w)*4+3]=n;
  alpha(44,110,255);alpha(99,109,255);alpha(100,115,2);
  const edge=paintBossPixels(raw,w,h,out,span,pad,bossMesh('dragon',{},0),feet);
  expect(edge).toBe(pad+110);
  const points=[...feet.entries()].filter(([,y])=>y>=0).map(([x,y]):[number,number]=>[x+.5-pad-72,y+1-pad-109]);
  const r=rotatedBossFoot(points,2,1,7,.5),l=rotatedBossFoot(points,2,-1,-7,.5);
  expect(r).toBeGreaterThan(3);
  expect(l).toBeCloseTo(r);
  expect(bossContactY(288,288,r,true)+r).toBe(288);
  for(const p of points)expect(rotateBossPoint(p,1,7)[1]).toBeLessThanOrEqual(r);
});

it('has separate wing/tail timing in Dragon flight and non-identical follow-through on the paws',()=>{
  const input:BossFrameInput={kind:'dragon',time:4.25,age:1,vx:120,vy:-80,ground:true,dead:false,
    action:null,tele:0,tell:0,swing:0,recoverUntil:0,phaseChange:0,script:false,flash:0};
  const travel=bossKeyDrawing(input);
  const ascent=bossKeyDrawing({...input,ground:false});
  expect(travel.pose.tip).not.toEqual(ascent.pose.tip);
  expect(Math.abs(travel.pose.front![1])).toBeGreaterThan(8);
  expect(Math.abs(travel.pose.back![1])).toBeLessThan(.001);
  const hit=bossKeyDrawing({...input,action:'combo',time:4.125,motion:{kind:'strike',start:4.12,duration:.24,accent:0}});
  const settle=bossKeyDrawing({...input,action:'combo',time:4.25,motion:{kind:'strike',start:4.12,duration:.24,accent:0}});
  expect(hit.pose.tailTip).not.toEqual(settle.pose.tailTip);
  expect(hit.pose.front).not.toEqual(settle.pose.front);
});

it('smooths the anticipation of a smaller guardian and renders death without root drift',()=>{
  const ogre={...base,sheet:'ogre',action:'slam',tell:.85};
  const open=bossRootTarget({...ogre,tele:.84});
  const ready=bossRootTarget({...ogre,tele:.10});
  expect(Math.abs(open.x)).toBeLessThan(Math.abs(ready.x));
  expect(bossRootTarget({...ogre,dead:true,tele:.1,vx:500})).toEqual({x:0,y:0,angle:0});
});
