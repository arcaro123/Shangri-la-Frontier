import type {Body} from '../physics/tiles';
import {TILE,type Lift,type Region} from './region';

export type Cabin=Lift & {y:number;target:number;riding:boolean};
type Rider=Body & {readonly cx:number;readonly cy:number};
type Seal={left:number;right:number;floor:number};

// lift_polish.merge joins touching shafts. Copy the stops so revisiting a
// region always starts with the original cabin positions and hidden rooms.
export function cabins(lifts:Lift[]){
  const result:Cabin[]=[];
  for(const lift of [...lifts].sort((a,b)=>a.x-b.x||a.high-b.high||a.low-b.low)){
    const prev=result.at(-1);
    const stops=[lift.high,...lift.stops,lift.low];
    if(prev&&prev.x===lift.x&&lift.high<=prev.low){
      prev.stops=[...new Set([...prev.stops,...stops])].sort((a,b)=>a-b);
      prev.low=prev.stops.at(-1)!;
    }else{
      result.push({...lift,stops:[...new Set(stops)].sort((a,b)=>a-b),
        y:lift.high,target:lift.high,riding:false});
    }
  }
  return result;
}

function nearest(stops:number[],feet:number){
  let index=0;
  for(let i=1;i<stops.length;i++){
    if(Math.abs(stops[i]-feet)<Math.abs(stops[index]-feet))index=i;
  }
  return index;
}

export class Transit{
  readonly lifts:Cabin[];
  readonly found=new Set<number>();
  private seal?:Seal;

  constructor(readonly r:Region){this.lifts=cabins(r.lifts)}
  get riding(){return this.lifts.some(l=>l.riding)}

  /** Keep a player already on a lift inside the closing arena. */
  lock(arena?:Seal){
    this.seal=arena;
    for(const l of this.lifts){
      const floor=this.sealedStop(l);
      if(floor!==undefined&&l.riding)l.target=floor;
    }
  }

  private sealedStop(l:Cabin){
    const s=this.seal;
    if(!s||l.x<s.left||l.x>s.right)return;
    const floor=l.stops[nearest(l.stops,s.floor)];
    if(Math.abs(floor-s.floor)<=TILE)return floor;
  }

  near(p:Rider,dir=0):Cabin|undefined{
    if(this.riding)return;
    const feet=p.y+p.h;
    let best:Cabin|undefined,distance=Infinity;
    for(const l of this.lifts){
      const dx=Math.abs(p.cx-l.x);
      if(l.target!==l.y||dx>48||dx>=distance||this.sealedStop(l)!==undefined)continue;
      const i=nearest(l.stops,feet);
      if(Math.abs(l.stops[i]-feet)>=12||l.stops[i+dir]===undefined)continue;
      best=l;distance=dx;
    }
    return best;
  }

  use(p:Rider,dir=0):boolean{
    const l=this.near(p,dir);
    if(!l)return false;
    const i=nearest(l.stops,p.y+p.h);
    const j=i+(dir||(i===0?1:-1));
    if(l.stops[j]===undefined)return false;
    if(Math.abs(l.y-l.stops[i])>.01){
      // A call only brings the empty cabin to the player.
      l.target=l.stops[i];
    }else{
      l.target=l.stops[j];l.riding=true;
      p.x=l.x-p.w/2;p.y=l.y-p.h;p.vx=p.vy=0;
    }
    return true;
  }

  step(p:Rider,dt:number){
    const tx=p.cx/TILE,ty=p.cy/TILE;
    this.r.secrets.forEach(({bounds:[x,y,w,h]},i)=>{
      if(tx>=x&&tx<x+w&&ty>=y&&ty<y+h)this.found.add(i);
    });
    for(const l of this.lifts){
      const gap=l.target-l.y;
      if(!gap&&!l.riding)continue;
      const step=dt*(l.ladder?250:320);
      // Snap the last fractional step so strict landing checks stay exact.
      l.y=Math.abs(gap)<=step?l.target:l.y+Math.sign(gap)*step;
      if(!l.riding)continue;
      p.prevX=p.x;p.prevY=p.y;
      p.x=l.x-p.w/2;p.y=l.y-p.h;p.vx=p.vy=0;p.ground=true;
      if(l.y===l.target){
        l.riding=false;
        p.safePosition=[p.x,p.y];
      }
    }
  }
}
