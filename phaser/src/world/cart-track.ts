import {clamp} from '../core/types';
import {TILE as T} from './region';

export type CartProfile={start:number;end:number;ys:number[];rail?:number[]};
export function cartRailProfile(start:number,end:number,ys:number[]){
  const span=Math.abs(end-start);
  // A low timber ramp on the lower side of every step. Extend the high
  // floor past its edge before descending, leaving room for both axles.
  return Array.from({length:span/4+1},(_,i)=>{
    const at=i*4;
    return Math.min(...ys.map((y,j)=>y+Math.max(0,Math.abs(at-j*T)-T/2-8)*.4));
  });
}
export function cartRailHeight(tr:CartProfile,x:number){
  const rail=tr.rail!;
  const i=clamp((x-tr.start)*Math.sign(tr.end-tr.start)/4,0,rail.length-1),lo=Math.floor(i);
  return rail[lo]+((rail[lo+1]??rail[lo])-rail[lo])*(i-lo);
}
