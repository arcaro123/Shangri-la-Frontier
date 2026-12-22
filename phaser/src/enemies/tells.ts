import {clamp} from '../core/types';
import type {Enemy} from './enemy';

export const SPIDER_DROP_TELL=.25;
export type TellKind='strike'|'shot'|'dive'|'leap'|'slam'|'charge'|'spell'|'heal'|'drop';
export type TellPhase='prepare'|'active'|'recover';
export type AttackTell={phase:TellPhase;kind:TellKind;progress:number;face:number;intensity:number;aimX?:number;aimY?:number};

function family(e:Enemy):TellKind{
  switch(e.spec.sheet){
    case 'archer':return 'shot';
    case 'mage':return e.state==='n3_channel'?'heal':'spell';
    case 'bat':return 'dive';
    case 'spider':return e.state==='drop'||e.state==='hang'?'drop':'leap';
    case 'slime':return 'leap';
    case 'golem':return 'slam';
    case 'ogre':return e.ogreAttack==='swing'?'strike':'slam';
    case 'minotaur':return 'charge';
    default:return 'strike';
  }
}

/** Presentation-only contract: reads actor time, never moves an actor or promises damage. */
export function attackTell(e:Enemy):AttackTell|null{
  if(e.spec.boss||e.dead)return null;
  let kind=family(e);
  const fromStart=e.visualStateAt===null?e.age:Math.max(0,e.time-e.visualStateAt);
  const progress=(seconds:number)=>clamp(e.visualDuration>.011?1-e.timer/e.visualDuration:fromStart/seconds,0,1);
  const state=e.state;
  let phase:TellPhase,q:number,face=e.face;
  if(state==='windup'||state==='n3_channel'){phase='prepare';q=progress(.55)}
  else if(state==='hang'&&e.timer>0){phase='prepare';q=clamp(1-e.timer/SPIDER_DROP_TELL,0,1)}
  else if(state==='attack'||state==='slam'||state==='land_attack'||state==='charge'||state==='leap'||state==='drop'||
    (state==='air'&&(kind!=='leap'||e.spec.sheet!=='slime'||e.jumpingAttack)&&!e.ground)){
    phase='active';q=progress(.45);
  }else if(state==='recover'||state==='dizzy'||state==='return'||state==='stagger'){
    phase='recover';q=state==='return'?clamp(fromStart/.55,0,1):progress(.55);
  }else if((kind==='shot'||kind==='spell')&&e.time-e.shotAt<.42){
    const age=e.time-e.shotAt;
    phase=age<.13?'active':'recover';q=clamp(phase==='active'?age/.13:(age-.13)/.29,0,1);face=e.shotFace;
  }else if(kind==='leap'&&e.spec.sheet==='spider'&&state==='chase'&&e.time-e.recoverAt<.20){
    phase='recover';q=clamp((e.time-e.recoverAt)/.20,0,1);
  }else return null;

  const intensity=(phase==='prepare'?.35+q*.65:phase==='active'?1-q*.40:.65*(1-q))*(e.stun>0?.40:1);
  const aimed=phase==='prepare'&&(kind==='shot'||kind==='spell'||kind==='dive')&&e.tx>0&&e.ty>0;
  return {phase,kind,progress:q,face,intensity,...(aimed?{aimX:e.tx,aimY:e.ty}:{})};
}
