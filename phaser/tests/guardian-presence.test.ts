import {guardianArticulation} from '../src/animations/guardian-articulation';
import {bossAttackClips} from '../src/animations/boss-frames';
import {expect,it} from 'vitest';
import {guardFamily,type GuardFamily} from '../src/animations/guardian-performance';
import {guardianProfile,GuardianPresence,type GuardianPresenceInput} from '../src/animations/guardian-presence';
import {ground} from '../src/bosses/ground';
import {arcane} from '../src/bosses/arcane';
import {finalBosses} from '../src/bosses/final';

const start:GuardianPresenceInput={
  family:'knight',time:4,face:1,vx:110,vy:0,ground:true,tele:0,alpha:1,dead:false,
  phaseChange:false,x:100,y:260,locked:false,specialPounce:false
};

it('covers scripted attacks through exactly one local system per guardian',()=>{
  const roster={...ground,...arcane,...finalBosses};
  expect(new Set([...Object.keys(roster).map(guardFamily),'ogre']).size).toBe(8);
  for(const [id,kit] of Object.entries(roster)){
    const family=guardFamily(id);
    for(const action of Object.keys(kit.actions)){
      const key=guardianArticulation(family,action,.1,.7,0);
      if(family==='dragon'||family==='king'){
        expect(bossAttackClips[family]).toContain(action);
        expect(key).toBeUndefined();
      }else if(family==='spider'&&action==='pounce'){
        expect(key).toBeUndefined(); // the bespoke leg mesh already owns it
      }else expect(key, id+'/'+action).toBeDefined();
    }
  }
  for(const action of ['charge','slam','swipe'])expect(guardianArticulation('ogre',action,.1,.7,0)).toBeDefined();
});

it('anchors short landings to actual terrain and keeps a distinct weight for each profile',()=>{
  const samples=[];
  for(const family of ['ogre','golem','spider','ghost','knight','mage','dragon','king'] as GuardFamily[]){
    const flow=new GuardianPresence();
    expect(flow.sample({...start,family,ground:false,vy:470}).landing).toBe(0);
    const land=flow.sample({...start,family,time:4.016});
    expect(land).toMatchObject({landing:1,contactX:100,contactY:260});
    const settle=flow.sample({...start,family,time:4.084,x:104});
    expect(settle.landing).toBeLessThan(1);
    expect(settle.contactX).toBe(100);
    samples.push(settle.landing);
    const end=flow.sample({...start,family,time:4.11,ground:false,vy:-240});
    expect(end.landing).toBe(0);
  }
  expect(new Set(samples.map(s=>JSON.stringify(s))).size).toBe(8);
  expect(guardianProfile('golem').land).toBeGreaterThan(guardianProfile('knight').land);
});

it('adds distinct drift for magic, skips interrupted contact and leaves the pounce compositor in control',()=>{
  const flow=new GuardianPresence();
  const ghost={...start,family:'ghost' as const,ground:false,vy:310,vx:220};
  flow.sample(ghost);
  const wake=flow.sample({...ghost,time:4.035,x:108,y:270});
  expect(wake.wake).toBeGreaterThan(.1);
  const fade=flow.sample({...ghost,time:4.05,alpha:.40});
  expect(fade.fade).toBeGreaterThan(.4);
  const jump=flow.sample({...ghost,time:4.07,x:320,alpha:0,ground:true});
  expect(jump).toMatchObject({landing:0,wake:0,fade:0});
  for(const patch of [{dead:true},{locked:true},{phaseChange:true},{specialPounce:true}]){
    const isolated=new GuardianPresence();
    isolated.sample({...start,ground:false,vy:480});
    expect(isolated.sample({...start,...patch,time:4.016})).toMatchObject({wake:0,landing:0});
    expect(isolated.sample({...start,time:4.032}).landing).toBe(0);
  }
});
