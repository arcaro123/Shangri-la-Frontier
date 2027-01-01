import {clamp,type Box} from '../core/types';
import type {Director} from './director';

type Point=readonly [number,number];

/** The thread is a finite segment. The enclosing box is only a cheap broad phase. */
export class SilkThread {
  readonly box:Box;
  constructor(readonly from:Point,readonly to:Point,readonly radius:number,readonly floor=Infinity){
    const x=Math.min(from[0],to[0])-radius,y=Math.min(from[1],to[1])-radius;
    this.box={x,y,w:Math.abs(to[0]-from[0])+2*radius,h:Math.abs(to[1]-from[1])+2*radius};
  }
  hits(b:Box){
    const [x,y]=this.from,dx=this.to[0]-x,dy=this.to[1]-y,r=this.radius;
    let lo=0,hi=1;
    for(const [origin,delta,min,max] of [[x,dx,b.x-r,b.x+b.w+r],[y,dy,b.y-r,b.y+b.h+r]]){
      if(Math.abs(delta)<.001){
        if(origin<min||origin>max)return false;
      }else{
        const t0=(min-origin)/delta,t1=(max-origin)/delta;
        lo=Math.max(lo,Math.min(t0,t1));hi=Math.min(hi,Math.max(t0,t1));
        if(lo>hi)return false;
      }
    }
    return true;
  }
}

// Extend both ends past the arena. There are no pins or loose tips in
// the room; the very same continuous line is used for collision and ink.
function roomStrand(arena:readonly [number,number],floor:number,x:number,y:number,slope:number,side:number,radius=7){
  const [left,right]=arena,margin=440;
  const point=(at:number):Point=>[at,y+(at-x)*slope];
  const a=point(left-margin),b=point(right+margin);
  return side<0?new SilkThread(a,b,radius,floor):new SilkThread(b,a,radius,floor);
}

export function loomThreads(arena:readonly [number,number],floor:number,aim:number,side:number){
  const [left,right]=arena,mid=(left+right)*.5,padding=(right-left)*.13;
  const x=clamp(aim,left+padding,right-padding),dir=Math.sign(side)||Math.sign(x-mid)||1;
  return [
    roomStrand(arena,floor,x,floor-25,-dir*.63,dir),
    roomStrand(arena,floor,x,floor-28,dir*.54,-dir),
    roomStrand(arena,floor,mid,floor-22,0,dir),
  ];
}

export function loomVolley(arena:readonly [number,number],floor:number,side:number){
  const width=arena[1]-arena[0],mid=(arena[0]+arena[1])/2;
  // Six high strands interlace, then the low thread closes the pattern.
  // Leave the same jump corridor across the room, not a random dead end.
  const span=Math.max(1,width/2),dir=Math.sign(side)||1;
  const highs=[-1,1].flatMap(sign=>[0,1,2].map(i=>
    roomStrand(arena,floor,mid,floor-157-i*24,sign*(26+i*7)/span,sign,6)));
  return [...highs,roomStrand(arena,floor,mid,floor-21,0,dir)];
}

export type LoomPattern='jump'|'left'|'right';
const patterns:readonly LoomPattern[]=['jump','left','right'];
const recentLoom=new WeakMap<Director,LoomPattern>();

export function chooseLoomPattern(last:LoomPattern|undefined,roll:number){
  const pool=patterns.filter(pattern=>pattern!==last);
  return pool[Math.min(pool.length-1,Math.floor(clamp(roll,0,1)*pool.length))];
}

/** Unlike the horizontal sweep, this fan leaves an open ground flank.
 * The same vertical jump puts the player into the two high cross threads. */
export function loomFlank(arena:readonly [number,number],floor:number,aim:number,open:-1|1){
  const [left,right]=arena,mid=(left+right)*.5,span=right-left;
  const entry=open<0?left:right;
  const front=clamp(Math.abs(aim-entry),span*.16,span*.85);
  const inward=-open,reach=Math.min(175,span-front-8);
  const five=[-.05,.14,.36,.67,1].map((step,i)=>
    roomStrand(arena,floor,entry+inward*(front+reach*step),floor-23,
      inward*(1.46-i*.15),open,7));
  return [...five,
    roomStrand(arena,floor,mid,floor-84,0,open,6),
    roomStrand(arena,floor,mid,floor-118,0,inward,6)
  ];
}

const openingStrands:Record<LoomPattern,readonly number[]>={
  jump:[0,1,2],left:[2,0,1],right:[1,2,0],
};

export const silkLife=.22;
export function* queenLoom(b:Director){
  const {a,e}=b,pattern=chooseLoomPattern(recentLoom.get(b),b.random());
  recentLoom.set(b,pattern);
  const side=pattern==='left'?-1:pattern==='right'?1:a.p.cx>=e.cx?-1:1;
  const order=openingStrands[pattern];
  e.vx=0;
  const place=(strands:SilkThread[],delay:number,multiplier:number)=>{
    const until=b.time+delay;
    for(const thread of strands)a.hazards.push({thread,box:()=>thread.box,delay,maxDelay:delay,
      arming:()=>until-b.time,life:silkLife,dmg:e.spec.dmg*multiplier});
  };
  for(let i=0;i<order.length;i++){
    const kind=order[i];
    // Aim at the current position when announcing each strand, never
    // change the strand once it is on screen.
    const thread=loomThreads(b.arena,b.floor,a.p.cx,side)[kind];
    e.face=thread.from[0]>=e.cx?1:-1;
    const delay=b.warn(i===0?.85:kind===2?.76:.64);
    place([thread],delay,kind===2?1.12:.9);
    if(i===0)a.cues.push('trap_warning');
    yield delay;
    b.swing=silkLife;
    a.cues.push('slash');
    a.impact(e.cx,e.y+e.h);
    yield silkLife+.09;
  }
  const volley=b.warn(pattern==='jump'?1.02:1.16);
  const fan=pattern==='jump'?loomVolley(b.arena,b.floor,side):
    loomFlank(b.arena,b.floor,a.p.cx,pattern==='left'?-1:1);
  place(fan,volley,1.08);
  a.cues.push('trap_warning');
  yield volley;
  b.swing=.33;
  a.cues.push('slash');a.impact(e.cx,e.y+e.h);
  yield silkLife+.12;
  b.showOpening('La reina recull els fils',.82);
  yield .82;
}
