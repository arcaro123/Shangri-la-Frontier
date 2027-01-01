import {expect,it} from 'vitest';
import {bossBody,aerialHeadroom,stillBody,type BossBodyInput} from '../src/animations/boss-body';
import {GuardianFlow,guardianPose} from '../src/animations/guardian';

const state:BossBodyInput={sheet:'dragon',time:4,face:1,vx:0,vy:0,ground:true,
  flying:false,tele:0,tell:0,swing:0,dead:false};
it('uses distinct launch, landing and settling effect envelopes with no sprite transforms',()=>{
  const leap=bossBody({...state,ground:false,vy:-540});
  expect(leap).toEqual({step:0,impact:0,trail:.36});
  const landed=bossBody({...state,motion:{kind:'impact',start:3.98,duration:.46,accent:0}});
  expect(landed.impact).toBeGreaterThan(.9);expect(landed.trail).toBe(0);
  expect(bossBody({...state,time:4.7,motion:{kind:'impact',start:3.98,duration:.46,accent:0}})).toEqual(stillBody);
});

it('matches the King trail to real flight and drops it in reduced motion or death',()=>{
  const king=Object.freeze({...state,sheet:'king',ground:false,flying:true});
  const hover=bossBody({...king,vx:155});
  const ready=bossBody({...king,vx:155,motion:{kind:'suspend',start:3.89,duration:.3,accent:0}});
  const dive=bossBody({...king,vx:260,vy:590,motion:{kind:'plunge',start:3.91,duration:1.5,accent:0}});
  expect(ready.trail).toBeLessThan(hover.trail);
  expect(dive.trail).toBeGreaterThan(hover.trail);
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
