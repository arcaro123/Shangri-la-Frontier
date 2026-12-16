import type {Fixture} from '../core/types';
export function ambientRGB(base:Fixture['lightBase'],frames:number):[number,number,number]{
  const k=Math.pow(.925,Math.max(0,frames));
  return base.initial.map((v,i)=>Math.max(0,Math.min(255,Math.round(base.target[i]+(v-base.target[i])*k)))) as [number,number,number];
}
