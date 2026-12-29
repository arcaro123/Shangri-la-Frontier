import {expect,test} from 'vitest';
import {RefugeMotion} from '../src/ui/refuge-motion';

const clips={idle:9,run:13,jump:13,roll:13};
const step=(p:RefugeMotion,n:number,dir=0,jump=false,hold=false,dash=false)=>{
  for(let i=0;i<n;i++)p.step(1/60,1200,dir,jump&&i===0,hold,dash&&i===0);
};
test('refuge shows acceleration, turn, and grounded stride poses',()=>{
  const p=new RefugeMotion();p.teleport(60);
  expect(p.pose(clips).role).toBe('idle');
  step(p,15,1);expect(p.pose(clips).role).toBe('run');
  expect(p.body.x).toBeGreaterThan(95);
  step(p,15,-1);
  expect(p.body.face).toBe(-1);
  expect(p.body.vx).toBeLessThan(0);
  step(p,40,-1);
  expect(p.body.x).toBe(32);
  expect(p.pose(clips).role).toBe('idle');
});
test('refuge jump supports a second jump and returns to the floor',()=>{
  const p=new RefugeMotion();p.teleport(180);
  step(p,16,0,true,true);
  expect(p.lift).toBeGreaterThan(50);
  expect(p.pose(clips).role).toBe('jump');
  step(p,12,0,true,true);
  expect(p.lift).toBeGreaterThan(90);
  step(p,1,0,true,true);
  expect(p.body.vy).toBeGreaterThan(-200); // No third jump in the air.
  step(p,100);
  expect(p.lift).toBe(0);
  expect(p.body.ground).toBe(true);
  expect(p.pose(clips).role).toBe('idle');
});
test('voltereta changes the pose and advances, then cooldown prevents a spam roll',()=>{
  const p=new RefugeMotion();p.teleport(225);
  step(p,12,0,false,false,true);
  expect(p.pose(clips).role).toBe('roll');
  expect(p.body.x).toBeGreaterThan(295);
  step(p,11,0,false,false);
  expect(p.body.roll).toBe(0);
  step(p,1,0,false,false,true);
  expect(p.body.roll).toBe(0);
  step(p,17,0,false,false);
  step(p,1,-1,false,false,true);
  expect(p.pose(clips).role).toBe('roll');
  expect(p.body.face).toBe(-1);
});
