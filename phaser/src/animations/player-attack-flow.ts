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

const weight:Record<WeaponGesture,number>={
  slash:1.04,quick:.66,cleave:1.34,crush:1.53,thrust:.9,whip:.82,
  guard:1.21,bow:.86,bolt:1.26,throw:.80,cast:1.02,
};
const step=(q:number,a:number,b:number)=>ease(clamp((q-a)/(b-a),0,1));
function windup(q:number,mass:number){
  // Clear silhouette for a brief beat without delaying the real strike window.
  return step(q,0,.91-Math.max(0,mass-1)*.20);
}
function release(q:number,mass:number){
  // Heavy styles hold slightly longer in preparation then cross the silhouette
  // in distinctly fewer frames. The first and last poses are still continuous.
  const accelerate=Math.max(.82,mass);
  return 1-(1-step(q,.035,.94))**(1.75*accelerate);
}
function follow(q:number){
  // A tiny follow-through bend, then back to the exact idle grip.
  return Math.min(1.08,(1-step(q,.095,1))*(1+.085*Math.sin(Math.PI*clamp(q/.19,0,1))));
}

/** Presentation only: hit/contact time still comes from combat. */
export function wristAngle(w:Weapon,a:Attack|null){
  const gesture=weaponGesture(w),[rest,windupAngle,contact]=wrist[gesture];
  if(!a)return rest;
  const {phase,q}=attackPhase(a),mass=weight[gesture];
  const inverse=(gesture==='slash'||gesture==='quick')&&a.combo%2===1;
  const start=inverse?-22:windupAngle,end=inverse?-112:contact;
  if(phase==='prepare')return mix(rest,start,windup(q,mass));
  if(phase==='strike')return mix(start,end,release(q,mass));
  return mix(rest,end,follow(q));
}
export function attackStance(a:Attack|null):Stance{
  if(!a)return neutral;
  const {phase,q}=attackPhase(a),gesture=weaponGesture(a.weapon),mass=weight[gesture];
  if(phase==='settle'&&q>=1-1e-8)return neutral;
  const power=sway[gesture]*(a.last?1.12:1)*(mass>1?1.05:1);
  const angle=(phase==='prepare'?mix(0,-.55,windup(q,mass)):
    phase==='strike'?mix(-.55,1,release(q,mass)):follow(q))*power*a.face;
  const dip=gesture==='crush'?2.9:gesture==='cleave'?2.05:gesture==='guard'?1.5:1;
  const drop=a.air?0:dip*(phase==='prepare'?windup(q,mass):phase==='strike'?1-release(q,mass):0);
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
    const q=1-Math.exp(-clamp(seconds,0,.065)*75);
    const next=clear||!prev||prev.key!==key?angle:prev.angle+shortest(prev.angle,angle)*q;
    this.wrist={key,angle:next};return next;
  }
  hide(){this.wrist=undefined}
}
