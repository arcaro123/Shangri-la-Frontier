import type {Point} from '../world/region';

export const miniSize=[147,66] as const;
export const miniCenter:Point=[73.5,33.5];
export function miniPin([x,y]:Point,occupied:readonly Point[],important:boolean):Point|undefined{
  const open=(a:number,b:number)=>a>=4&&a<=miniSize[0]-4&&b>=4&&b<=miniSize[1]-4&&
    occupied.every(([px,py])=>Math.abs(a-px)>=6||Math.abs(b-py)>=6);
  if(open(x,y))return [x,y];
  if(!important)return;
  x=Math.max(4,Math.min(miniSize[0]-4,x));y=Math.max(4,Math.min(miniSize[1]-4,y));
  for(const [a,b] of [[x,y],[x+7,y],[x-7,y],[x,y+7],[x,y-7],[x+7,y+7],[x-7,y+7],[x+7,y-7],[x-7,y-7]])
    if(open(a,b))return [a,b];
}
