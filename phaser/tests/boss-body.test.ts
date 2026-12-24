import {expect,it} from 'vitest';
import {bossBody,aerialHeadroom,stillBody,type BossBodyInput} from '../src/animations/boss-body';
import {GuardianFlow,guardianPose} from '../src/animations/guardian';

const state:BossBodyInput={sheet:'dragon',time:4,face:1,vx:0,vy:0,ground:true,
  flying:false,tele:0,tell:0,swing:0,dead:false};
it('compresses the Dragon for a jump but draws back and stretches it before breathing',()=>{
  const ready={...state,tele:.15,tell:.75};
  const leap=bossBody({...ready,action:'leap'});
  const breath=bossBody({...ready,action:'breath'});
  expect(leap.sy).toBeLessThan(.87);expect(breath.sy).toBeGreaterThan(1.07);
  expect(leap.angle).toBeGreaterThan(0);expect(breath.angle).toBeLessThan(0);
  expect(bossBody({...ready,action:'breath',face:-1}).angle).toBe(-breath.angle);
});

it('gives successive claw attacks opposite silhouettes and resolves to neutral after impact',()=>{
  const hit={...state,swing:.16,motion:{kind:'strike',start:3.96,duration:.24,accent:0} as const};
  const a=bossBody(hit),b=bossBody({...hit,motion:{...hit.motion,accent:1}});
  expect(a.angle).toBeGreaterThan(8);expect(b.angle).toBeLessThan(-5);
  const landed=bossBody({...state,motion:{kind:'impact',start:3.98,duration:.46,accent:0}});
  expect(landed.impact).toBeGreaterThan(.9);expect(landed.sy).toBeLessThan(.82);
  expect(bossBody({...state,time:4.7,motion:{kind:'impact',start:3.98,duration:.46,accent:0}})).toEqual(stillBody);
});

it('differentiates the King hovering, suspending and plunging, without writing to input',()=>{
  const king=Object.freeze({...state,sheet:'king',ground:false,flying:true});
  const hover=bossBody({...king,vx:155});
  const ready=bossBody({...king,motion:{kind:'suspend',start:3.99,duration:.3,accent:0}});
  const dive=bossBody({...king,vx:260,vy:590,motion:{kind:'plunge',start:3.91,duration:1.5,accent:0}});
  expect(hover.angle).not.toBe(0);
  expect(ready.sy).toBeGreaterThan(hover.sy);
  expect(dive.angle).toBeGreaterThan(28);expect(dive.trail).toBeGreaterThan(hover.trail);
  expect(king).toMatchObject({vx:0,tele:0,time:4});
  expect(bossBody({...king,vx:210},true)).toEqual(stillBody);
  expect(bossBody({...king,dead:true,vx:210})).toEqual(stillBody);
});

it('switches atlas roles at the attack events without changing native playback',()=>{
  const s={time:4,ground:false,flying:true,sheet:'king',tele:.3,tell:.8,
    motion:{kind:'rise',start:3.7,duration:.82,accent:0} as const};
  expect(guardianPose('king',{},s).role).toBe('windup');
  const flow=new GuardianFlow();
  expect(guardianPose('king',{},{...s,expressive:true},flow).role).toBe('flight');
  const second=guardianPose('king',{},{...s,time:4.3,tele:0,expressive:true,motion:{kind:'cast',start:4.29,duration:.25,accent:0}},flow);
  expect(second.role).toBe('attack_alt');
  expect(second.index).toBeGreaterThanOrEqual(6);
});

it('frames an ascending boss without pushing the player behind the HUD',()=>{
  expect(aerialHeadroom(100,300,74,190,20)).toBe(87);
  expect(aerialHeadroom(100,300,74,190,-100)).toBeLessThanOrEqual(314-226);
  expect(aerialHeadroom(100,300,74,600,0)).toBe(0);
  expect(aerialHeadroom(100,300,74,190,20,true)).toBe(0);
});
