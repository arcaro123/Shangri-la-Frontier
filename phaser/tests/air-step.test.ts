import {expect,it} from 'vitest';
import {airStepDuration,airStepFrame,airStepHands,airStepKey} from '../src/animations/air-step';
import {PlayerVisualMotion} from '../src/animations/player-motion';
import {weaponGrip} from '../src/animations/grip';
import {playerPose} from '../src/animations/poses';
import type {Fixture,Weapon} from '../src/core/types';
import type {Player} from '../src/player/player';

const fixture={
  player:{artHeight:85},geometry:{player:{x:53,y:110,height:85}},
  clips:{player:{roll:13,jump:13,run:13,idle:9,heal:8,hurt:6}},
  art:{player_roll:13,player_jump:13,player_run:13,player_idle:9,player_heal:8,player_hurt:6},
} as unknown as Fixture;
const actor=()=>({ground:false,vy:-600,vx:0,x:0,face:1,hp:100,attack:null,roll:0,stun:0,healT:0,time:0,visual:new PlayerVisualMotion()});
it('gives only the second jump five cels, with native and missing-texture fallback',()=>{
  const p=actor(),asPlayer=()=>p as unknown as Player;
  p.visual.launch(false);
  expect(playerPose(fixture,asPlayer(),undefined,true,true).sheet).toBe('player_jump');
  p.visual.launch(true);
  for(let i=0;i<5;i++){
    p.visual.airStep=airStepDuration*(1-(i+.1)/5);
    expect(playerPose(fixture,asPlayer(),undefined,true,true)).toMatchObject({sheet:airStepKey,index:i});
    expect(playerPose(fixture,asPlayer()).sheet).toBe('player_jump');
  }
  expect(airStepFrame(airStepDuration+1)).toBe(0);
  expect(airStepFrame(-1)).toBe(4);
});
it('drops the air pose immediately on a roll or landing',()=>{
  const p=actor(),asPlayer=()=>p as unknown as Player;
  p.visual.launch(true);
  p.roll=.25;
  expect(playerPose(fixture,asPlayer(),undefined,true,true).sheet).toBe('player_roll');
  const old=p.visual.before(p,1/60);
  p.roll=0;p.ground=true;p.vy=0;
  p.visual.after(p,old,1/60,545);
  expect(p.visual.airStep).toBe(0);
  expect(playerPose(fixture,asPlayer(),undefined,true,true).sheet).toBe('player_jump');
});
it('locks the weapon to the same hand in all new cels and mirrors around the body',()=>{
  const w={id:'espasa',style:'slash'} as Weapon;
  for(let i=0;i<5;i++){
    const [x,y]=airStepHands[i],p={sheet:airStepKey,index:i,anchor:[53/128,110/128] as [number,number],scale:1};
    expect(weaponGrip(p,200,300,1,w,null,false)).toMatchObject({x:200+x-53,y:300+y-110});
    expect(weaponGrip(p,200,300,-1,w,null,false)).toMatchObject({x:200-x+53,y:300+y-110});
  }
});
