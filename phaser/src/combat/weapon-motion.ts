import {clamp,type Weapon} from '../core/types';
import type {Attack} from './attack';

export type WeaponGesture='slash'|'quick'|'cleave'|'crush'|'thrust'|'whip'|'guard'|'bow'|'bolt'|'throw'|'cast';
export type AttackPhase='prepare'|'strike'|'settle';

export function weaponGesture(w:Weapon):WeaponGesture{
  if(w.kind==='magic')return 'cast';
  if(w.kind==='ranged')return w.proj==='dagger'?'throw':w.proj==='bolt'||w.id==='ballesta'?'bolt':'bow';
  if(w.style==='thrust')return 'thrust';
  if(w.style==='shield')return 'guard';
  if(w.style==='whip')return 'whip';
  if(w.id==='maca'||w.id==='gran')return 'crush';
  if(w.id==='guadanya'||w.id==='destral')return 'cleave';
  if(w.id==='daga'||w.id==='katana')return 'quick';
  return 'slash';
}

export function attackPhase(a:Attack,t=a.t):{phase:AttackPhase;q:number}{
  const {startup,active,recovery}=a.weapon;
  if(t<startup)return {phase:'prepare',q:clamp(t/Math.max(.001,startup),0,1)};
  if(t<startup+active)return {phase:'strike',q:clamp((t-startup)/Math.max(.001,active),0,1)};
  return {phase:'settle',q:clamp((t-startup-active)/Math.max(.001,recovery*(a.last?1.4:1)),0,1)};
}

/** Restore steering before the recovery pose ends, without changing any hit or attack timer. */
export function recoveryMove(a:Attack){
  const {phase,q}=attackPhase(a);
  if(phase!=='settle'||a.weapon.kind!=='melee'&&!a.fired)return a.weapon.move;
  const gesture=weaponGesture(a.weapon);
  const from=gesture==='crush'||gesture==='cleave'?.50:gesture==='quick'?.20:.36;
  const n=clamp((q-from)/(1-from),0,1),blend=n*n*(3-2*n);
  return a.weapon.move+(1-a.weapon.move)*blend;
}

type Stance={plant:number;drive:number;settle:number;lean:number;tail:number};
const stances:Record<WeaponGesture,Stance>={
  slash:{plant:.62,drive:145,settle:.64,lean:6,tail:.10},
  quick:{plant:.84,drive:176,settle:.86,lean:8,tail:.06},
  cleave:{plant:.30,drive:91,settle:.51,lean:9,tail:.15},
  crush:{plant:.16,drive:104,settle:.41,lean:11,tail:.16},
  thrust:{plant:.49,drive:185,settle:.60,lean:8,tail:.13},
  whip:{plant:.62,drive:67,settle:.76,lean:5,tail:.15},
  guard:{plant:.33,drive:60,settle:.63,lean:4,tail:.095},
  bow:{plant:.58,drive:-13,settle:.77,lean:-3,tail:.08},
  bolt:{plant:.43,drive:-46,settle:.63,lean:-6,tail:.10},
  throw:{plant:.88,drive:26,settle:.91,lean:5,tail:.075},
  cast:{plant:.45,drive:0,settle:.65,lean:4,tail:.13},
};

export function weaponMotion(a:Attack,t=a.t){
  const gesture=weaponGesture(a.weapon),s=stances[gesture],{phase,q}=attackPhase(a,t);
  const combo=gesture==='slash'||gesture==='quick';
  const step=combo?(a.last?1.13:a.combo%2===1?.76:1):1;
  const momentum=a.weapon.lunge===undefined?1:clamp(a.weapon.lunge/Math.abs(s.drive||1),.68,1.3);
  // Most projectile windows are shorter than one display tick. Keep recoil for a short
  // release beat after firing so the launch is felt at 60 Hz as well.
  const release=phase==='settle'&&a.weapon.kind==='ranged'?1-clamp(q*a.weapon.recovery/.085,0,1):0;
  const progress=phase==='prepare'?-q*.46:phase==='strike'?1-q*.48:Math.max(release*.67,(1-q)*.34);
  const anticipation=phase==='prepare'?Math.sin(q*Math.PI*.85):0;
  // Stride curves are separate from damage/recovery timings; a missed swing still has a follow-through.
  const input=phase==='prepare'?1-(1-s.plant)*q:phase==='strike'?s.plant: s.settle+(1-s.settle)*q;
  let push=phase==='strike'?s.drive*step*(1-q)**.64:s.drive*release*.77;
  if(a.weapon.kind==='melee')push*=momentum;
  return {gesture,phase,q,input,push,lean:progress*s.lean,drop:anticipation*(gesture==='crush'?3:1.55),tail:s.tail};
}

/** Ground-only attack impulse. Keep input against the strike available instead of forcing a fixed lunge. */
export function attackFootwork(a:Attack,velocity:number,dir:number,dt:number){
  const {input,push}=weaponMotion(a,a.t+Math.min(dt,.02)*.5);
  const thrust=push*a.face*(dir===-a.face?.72:1);
  return clamp(velocity*input+thrust,-296,296);
}
