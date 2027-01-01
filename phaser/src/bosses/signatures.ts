import {clamp} from '../core/types';
import type {Director} from './director';

export type Signature = 'fault'|'silk'|'echo'|'rune'|'edict'|'clawfall'|'hook-sweep'|'shards'|'blade';
const colors:Record<Signature,number[]>={
  fault:[238,176,112],silk:[215,233,193],echo:[143,214,254],rune:[209,155,255],
  edict:[252,191,119],clawfall:[255,157,92],'hook-sweep':[231,173,110],shards:[155,220,255],blade:[229,224,255]
};

/** Snapshot hazard geometry. A tell and its hit never track the player after
 * appearing, and the same bounds drive both rendering and collision. */
export function signature(
  b:Director,fx:Signature,cx:number,width:number,height:number,delay:number,life:number,
  bottom=b.floor,damage=1,
){
  const [lo,hi]=b.arena;
  const w=Math.min(width,hi-lo-16);
  if(w<=0)return;
  const x=clamp(cx-w/2,lo+8,hi-8-w);
  const box={x,y:bottom-height,w,h:height};
  b.hazard(()=>box,life,b.e.spec.dmg*damage,delay,colors[fx],fx,true);
}

export function ahead(b:Director,dist:number){return b.e.cx+b.e.face*dist}
