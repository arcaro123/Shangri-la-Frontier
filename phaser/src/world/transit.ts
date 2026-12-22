import type {Body,Tiles} from '../physics/tiles';
import {TILE,type Lift,type Region} from './region';
import {inSecret} from './secret-room';

export type Cabin=Lift & {y:number;target:number;riding:boolean};
type Rider=Body & {readonly cx:number;readonly cy:number};
type Seal={left:number;right:number;floor:number};
export const CABIN_HALF=62;
const overlapsCabin=(p:Rider,l:Cabin)=>p.x+p.w>l.x-CABIN_HALF+.01&&p.x<l.x+CABIN_HALF-.01;
export function cabinSignal(c:Cabin,stop:number){
  return Math.abs(c.y-stop)<.01?'ready':c.target===stop?'incoming':'remote';
}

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

  constructor(readonly r:Region,readonly walkable=false){this.lifts=cabins(r.lifts)}
  get fixedRide(){return this.lifts.some(l=>l.riding&&(!this.walkable||l.ladder))}
  prepare(p:Rider,tiles:Tiles){
    if(!this.walkable)return;
    const nearby=this.lifts.filter(l=>!l.ladder&&Math.abs(l.x-p.cx)<185&&Math.abs(l.y-(p.y+p.h))<48);
    tiles.setMovingSurfaces(p,nearby.map(l=>({left:l.x-CABIN_HALF,right:l.x+CABIN_HALF,y:l.y})));
  }
  waiting(p:Rider){
    const feet=p.y+p.h;
    return this.walkable&&this.lifts.some(l=>!l.ladder&&Math.abs(l.x-p.cx)<=56&&
      l.stops.some(s=>Math.abs(s-feet)<12&&cabinSignal(l,s)==='incoming'));
  }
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
      if(this.walkable&&!l.ladder){
        p.prevX=p.x;p.prevY=p.y=l.y-p.h;p.vx=p.vy=0;p.ground=true;
      }else{
        p.x=l.x-p.w/2;p.y=l.y-p.h;p.vx=p.vy=0;
      }
    }
    return true;
  }

  step(p:Rider,dt:number,tiles?:Tiles){
    const tx=p.cx/TILE,ty=p.cy/TILE;
    this.r.secrets.forEach((s,i)=>{
      if(inSecret(s,tx,ty))this.found.add(i);
    });
    for(const l of this.lifts){
      const gap=l.target-l.y;
      if(!gap&&!l.riding)continue;
      const previous=l.y;
      const step=dt*(l.ladder?250:320);
      // Snap the last fractional step so strict landing checks stay exact.
      l.y=Math.abs(gap)<=step+(this.walkable?1e-8:0)?l.target:l.y+Math.sign(gap)*step;
      if(this.walkable&&!l.ladder){
        // No mount lock: ground contact transfers only the cabin's vertical
        // motion. A jump or step off uses normal physics, never a teleport.
        const feet=p.y+p.h,onTop=overlapsCabin(p,l)&&p.vy>=0&&
          (p.ground&&Math.abs(feet-previous)<.08||gap<0&&feet>=l.y&&feet<previous);
        const carried=onTop&&(!tiles||tiles.fits(p,p.x,l.y-p.h));
        l.riding=carried&&l.y!==l.target;
        if(carried){p.y=l.y-p.h;p.vy=0;p.ground=true;p.safePosition=[p.x,p.y]}
        continue;
      }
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
