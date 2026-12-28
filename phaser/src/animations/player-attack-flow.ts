import {clamp,type Weapon} from '../core/types';
import type {Attack} from '../combat/attack';
import {attackPhase,weaponGesture,type WeaponGesture} from '../combat/weapon-motion';

const ease=(q:number)=>q*q*(3-2*q);
const mix=(a:number,b:number,q:number)=>a+(b-a)*q;
type Angles=readonly [rest:number,windup:number,contact:number];
const wrist:Record<WeaponGesture,Angles>={
  slash:[-65,-142,31],quick:[-61,-113,23],cleave:[-66,-143,60],crush:[-72,-155,70],
  thrust:[-70,-25,0],whip:[47,-33,17],guard:[0,-13,7],
  bow:[-12,-6,0],bolt:[-17,-11,0],throw:[-65,-105,-5],cast:[-77,-94,8],
};
type Stance={angle:number;drop:number};
const neutral:Stance={angle:0,drop:0};
const sway:Record<WeaponGesture,number>={
  slash:7,quick:5.5,cleave:9,crush:10,thrust:7,whip:5,
  guard:4,bow:-3,bolt:-5,throw:5,cast:4,
};

/** Visual phases share end poses; hit/contact time still comes from combat. */
export function wristAngle(w:Weapon,a:Attack|null){
  const gesture=weaponGesture(w),[rest,windup,contact]=wrist[gesture];
  if(!a)return rest;
  const {phase,q}=attackPhase(a);
  const inverse=(gesture==='slash'||gesture==='quick')&&a.combo%2===1;
  const start=inverse?-22:windup,end=inverse?-112:contact;
  if(phase==='prepare')return mix(rest,start,ease(q));
  if(phase==='strike')return mix(start,end,1-(1-q)**2);
  return mix(end,rest,ease(q));
}
export function attackStance(a:Attack|null):Stance{
  if(!a)return neutral;
  const {phase,q}=attackPhase(a),gesture=weaponGesture(a.weapon);
  if(phase==='settle'&&q>=1-1e-8)return neutral;
  const power=sway[gesture]*(a.last?1.12:1);
  const angle=(phase==='prepare'?mix(0,-.48,ease(q)):
    phase==='strike'?mix(-.48,1,1-(1-q)**2):1-ease(q))*power*a.face;
  const dip=gesture==='crush'?2.4:gesture==='cleave'?1.65:1;
  const drop=a.air?0:dip*(phase==='prepare'?ease(q):phase==='strike'?1-ease(q):0);
  return {angle,drop};
}
const shortest=(from:number,to:number)=>((to-from+540)%360+360)%360-180;

export class PlayerAttackFlow{
  private stance:Stance=neutral;
  private wrist?:{key:string;angle:number};
  sample(a:Attack|null,seconds:number,clear=false,ground=true):Stance{
    if(clear)return this.stance=neutral;
    const target=attackStance(a),q=1-Math.exp(-clamp(seconds,0,.065)*35);
    return this.stance={angle:mix(this.stance.angle,target.angle,q),drop:ground?mix(this.stance.drop,target.drop,q):0};
  }
  orient(key:string,angle:number,seconds:number,clear=false):number{
    // Do not sweep across the body on a facing/weapon swap; tuck only the
    // currently equipped weapon. Never interpolate position away from the fist.
    const prev=this.wrist;
    const q=1-Math.exp(-clamp(seconds,0,.065)*54);
    const next=clear||!prev||prev.key!==key?angle:prev.angle+shortest(prev.angle,angle)*q;
    this.wrist={key,angle:next};return next;
  }
  hide(){this.wrist=undefined}
}
