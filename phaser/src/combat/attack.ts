import {Box,Weapon,overlap} from '../core/types';
export interface Attack{
  charged?:boolean;guardianReady?:boolean;legendReady?:boolean;switched?:boolean;air?:boolean;low?:boolean;activeMods?:string[];
  used?:Set<string>;hits?:number;
  weapon:Weapon;t:number;combo:number;last:boolean;hit:Set<string>;fired:boolean;face:number}
export const total=(a:Attack)=>a.weapon.startup+a.weapon.active+a.weapon.recovery*(a.last?1.4:1);
export function createAttack(w:Weapon,combo:number,face:number):Attack{return {weapon:w,t:0,combo,last:w.combo>1&&combo===w.combo-1,hit:new Set(),fired:false,face}}
export function strikeBox(p:Box,a:Attack):Box{const [r,h]=a.weapon.reach;const rw=r*(a.last?1.25:1),rh=h*(a.last?1.15:1);return {x:a.face>0?p.x+p.w:p.x-rw,y:p.y+p.h/2-rh/2,w:rw,h:rh}}
export function contact(a:Attack,box:Box,id:string,target:Box){if(a.hit.has(id)||!overlap(box,target))return false;a.hit.add(id);return true}

// Match the installed Vortex native substep wrapper. Contact and preparation
// are sampled at 120 Hz, completed recovery at 60 Hz. Render rate is irrelevant.
export function advanceAttack(a:Attack,dt:number,rate:number,onSlice:(a:Attack,previous:number)=>void):boolean{
  let remaining=dt;const speed=Math.max(1,rate),mult=Math.max(.5,Math.min(a.weapon.id==='bacul_foc'||a.weapon.ammo?.[1]===0?1:1.5,rate));
  while(remaining>1e-8){
    const w=a.weapon;
    const recovering=a.t>w.startup+w.active+1/120&&(w.kind==='melee'||a.fired);
    const step=Math.min(remaining,(recovering?1/60:1/120)/speed);
    const prev=a.t;a.t+=step*mult;onSlice(a,prev);
    if(a.t>=total(a))return false;
    remaining-=step;
  }
  return true;
}
export function activeContact(a:Attack,previous:number){
  return a.weapon.kind==='melee'&&a.t>=a.weapon.startup&&previous<a.weapon.startup+a.weapon.active;
}
export function attackDamage(a:Attack,classDamage:number,comboBonus:number,spell=1,brut=0,tact=0,dmgLvl=0){
  const w=a.weapon;
  const base=w.dmg*((1+.15*dmgLvl)*classDamage)*(w.kind==='magic'?spell:1);
  return base*(1+.10*(w.kind==='melee'?brut:tact))*(w.kind==='melee'&&a.last?1.5*comboBonus:1);
}

export function attackCue(w:Weapon){
  if(w.kind==='magic'){
    switch(w.proj){
      case 'black_sun':case 'guardian_ember':case 'fire':return 'magic_fire';
      case 'ice':return 'magic_ice';
      case 'storm_needle':case 'lightning':return 'magic_lightning';
      default:return 'spell';
    }
  }
  if(w.kind==='ranged')return 'shoot';
  if(w.style==='shield'||w.style==='whip'||w.style==='thrust')return w.style;
  if(w.dmg>=20||['maca','destral','gran'].includes(w.id))return 'heavy';
  return w.id==='daga'||w.id==='katana'?'light_attack':'slash';
}
