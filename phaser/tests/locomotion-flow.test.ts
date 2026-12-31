import {expect,it} from 'vitest';
import {LocomotionFlow,locomotionTarget,presentCycle} from '../src/animations/locomotion-flow';
import {portraitGrip} from '../src/rendering/weapon-fx';
import {PlayerVisualMotion} from '../src/animations/player-motion';
import {creaturePose} from '../src/animations/creature';

const base={kind:'player' as const,active:true,ground:true,vx:230,vy:0,face:1};
it('interpolates sway in both directions without leaning into a wall or lowering planted feet',()=>{
  const flow=new LocomotionFlow();
  const a=flow.sample(base,1/120),b=flow.sample(base,1/120);
  expect(a.angle).toBeGreaterThan(0);
  expect(b.angle).toBeGreaterThan(a.angle);
  const c=flow.sample({...base,vx:-230,face:-1},1/120);
  expect(c.angle).toBeLessThan(b.angle);expect(c.angle).toBeGreaterThan(-2.3);
  const d=flow.sample({...base,hitWall:1,landing:.8},1/120);
  expect(d.lift).toBe(0);
  expect(d.sy).toBeLessThan(1);expect(d.sy).toBeGreaterThanOrEqual(.975);
  expect(flow.sample(base,1/120,true)).toEqual({angle:0,lift:0,sy:1});
  expect(locomotionTarget({...base,active:false})).toEqual({angle:0,lift:0,sy:1});
});

it('keeps visually continuous flight and wraps a stride forwards, not through its middle',()=>{
  const flyer={...base,kind:'flyer' as const,ground:false,vy:-180,cycle:.24};
  expect(locomotionTarget(flyer).lift).toBeCloseTo(locomotionTarget({...flyer,cycle:.26}).lift);
  expect(locomotionTarget({...flyer,vy:180}).angle).toBeGreaterThan(locomotionTarget(flyer).angle);
  expect(presentCycle(.98,.02,.25)).toBeCloseTo(.99);
  expect(presentCycle(.98,.02,.75)).toBeCloseTo(.01);
  expect(presentCycle(.7,.2,.4)).toBe(.2);
  expect(presentCycle(null,.2,.4)).toBe(.2);
});

it('uses the rendered portion of a player stride while keeping the legacy exact frame by default',()=>{
  const m=new PlayerVisualMotion();
  const p={...base,x:0,time:0,hp:100,attack:null,roll:0,stun:0};
  const clips={run:13,idle:9,jump:13};
  const dt=1/60;
  m.after(p,m.before(p,dt),dt,0);
  const prev=m.before(p,dt);p.x+=12;m.after(p,prev,dt,0);
  expect(m.sample(p,clips,.2).index).toBe(1);
  expect(m.sample(p,clips).index).toBe(2);
  expect(m.sample(p,clips,1)).toEqual(m.sample(p,clips));
});

it('interpolates only enemy walking poses, never a tell or striking frame',()=>{
  const e={state:'walk',time:4,age:.31,timer:0,face:1,vx:70,walkPhase:.52};
  const c={walk:13,idle:9,attack:13,special:13,hurt:9,death:9};
  const phase={walk:.44,flight:null};
  expect(creaturePose('skeleton',c,e,phase).index).not.toBe(creaturePose('skeleton',c,e).index);
  for(const state of ['windup','attack','recover','dead']){
    const actor={...e,state};
    expect(creaturePose('skeleton',c,actor,phase)).toEqual(creaturePose('skeleton',c,actor));
  }
});

it('moves the held weapon with the transformed fist, including compression with no rotation',()=>{
  const fist={x:14,y:10,angle:15};
  expect(portraitGrip(fist,10,20,0,.98)).toEqual({...fist,y:10.2});
  const tilted=portraitGrip(fist,10,20,90,.98);
  expect(tilted.x).toBeCloseTo(19.8);expect(tilted.y).toBeCloseTo(24);
  expect(tilted.angle).toBe(105);
});
