import {Box,Weapon,overlap} from '../core/types';
export interface Attack{weapon:Weapon;t:number;combo:number;last:boolean;hit:Set<string>;fired:boolean;face:number}
export const total=(a:Attack)=>a.weapon.startup+a.weapon.active+a.weapon.recovery*(a.last?1.4:1);
export function createAttack(w:Weapon,combo:number,face:number):Attack{return {weapon:w,t:0,combo,last:w.combo>1&&combo===w.combo-1,hit:new Set(),fired:false,face}}
export function strikeBox(p:Box,a:Attack):Box{const [r,h]=a.weapon.reach;const rw=r*(a.last?1.25:1),rh=h*(a.last?1.15:1);return {x:a.face>0?p.x+p.w:p.x-rw,y:p.y+p.h/2-rh/2,w:rw,h:rh}}
export function contact(a:Attack,box:Box,id:string,target:Box){if(a.hit.has(id)||!overlap(box,target))return false;a.hit.add(id);return true}
