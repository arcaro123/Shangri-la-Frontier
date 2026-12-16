import type {Body,Tiles} from '../physics/tiles';
import type {Fixture} from '../core/types';
const feet=(e:Body)=>e.y+e.h;
const cx=(e:Body)=>e.x+e.w/2;
const cy=(e:Body)=>e.y+e.h/2;
const sign=(n:number)=>n>=0?1:-1;
export type MoveChoice=[number,number,boolean];
function cells(e:Body,t:Tiles,y:number){const a:string[]=[];for(let x=Math.floor((e.x+2)/t.size);x<=Math.floor((e.x+e.w-2)/t.size);x++)a.push(t.tile(x,y));return a}
function supported(e:Body,t:Tiles){const y=Math.floor((feet(e)+2)/t.size);const row=cells(e,t,y);return row.some(v=>v==='#'||v==='=')&&!row.includes('S')&&!cells(e,t,y-1).includes('S')}
function platform(e:Body,t:Tiles){const y=Math.round(feet(e)/t.size),row=cells(e,t,y);return Math.abs(feet(e)-y*t.size)<=2&&row.includes('=')&&!row.includes('#')}
export function trial(e:Body,t:Tiles,f:Pick<Fixture,'gravity'|'maxFall'>,vx:number,vy:number,drop=false):[number,number,number]|null{
  const ghost:Body={x:e.x,y:e.y,w:e.w,h:e.h,vx,vy,ground:false,prevX:e.x,prevY:e.y,stepUp:e.stepUp,flying:e.flying,safePosition:e.safePosition};
  const start=feet(e);let air=false;
  for(let i=0;i<24;i++){ghost.vx=vx;ghost.vy=Math.min(f.maxFall,ghost.vy+f.gravity*.05);t.move(ghost,.05,drop&&feet(ghost)<start+3);if(ghost.hitWall)vx=0;air=air||!ghost.ground;if(feet(ghost)>start+160)return null;
    if(air&&ghost.ground)return supported(ghost,t)&&Math.abs(cx(ghost)-cx(e))+Math.abs(feet(ghost)-start)>20?[cx(ghost),cy(ghost),(i+1)*.05]:null;
    if(!air&&i>=8)return null;
  }return null;
}
export function plan(e:Body,t:Tiles,f:Pick<Fixture,'gravity'|'maxFall'>,tx:number,ty:number):MoveChoice|null{
  const d=sign(tx-cx(e)),heavy=e.h>=100,speed=heavy?155:195,jump=heavy?-590:-650;
  const candidates:MoveChoice[]=[[d*speed,jump,false],[d*speed*.55,jump,false],[0,jump,false]];
  if(ty-cy(e)>24){candidates.unshift([d*speed,0,false]);if(platform(e,t))candidates.unshift([0,0,true],[d*speed*.55,0,true])}
  let best:MoveChoice|null=null,score=Math.hypot(tx-cx(e),(ty-cy(e))*1.25)-18;
  for(const c of candidates){const r=trial(e,t,f,...c);if(!r)continue;const [x,y,duration]=r;if(ty<cy(e)-36&&y>cy(e)+12)continue;const cost=Math.hypot(tx-x,(ty-y)*1.25)+duration*9;if(cost<score){score=cost;best=c}}
  return best;
}
export class Pursuit{
  jumpCd=0;nextPath=0;motion:{vx:number;start:number;drop:boolean;air:boolean;elapsed:number}|null=null;drop=false;
  update(e:Body,t:Tiles,f:Pick<Fixture,'gravity'|'maxFall'>,p:Body,time:number,dt:number,archer:boolean,budget:{remaining:number}){
    this.jumpCd=Math.max(0,this.jumpCd-dt);this.drop=false;
    const m=this.motion;
    if(m){m.elapsed+=dt;if(!e.ground)m.air=true;if((e.ground&&m.air&&m.elapsed>.09)||m.elapsed>1.5)this.motion=null;else{if(e.hitWall)m.vx=0;e.vx=m.vx;this.drop=m.drop&&feet(e)<m.start+3;return true}}
    const tx=cx(p),ty=feet(p)-e.h/2,dx=tx-cx(e),dy=ty-cy(e);
    if(!e.ground||Math.abs(dx)>=480||Math.abs(cy(p)-cy(e))>=240||!t.clear(cx(e),cy(e),cx(p),cy(p)))return false;
    if(archer&&Math.abs(dy)<95)return false;
    if(Math.abs(dx)<15&&Math.abs(dy)<30)return false;
    if(!(Math.abs(dy)>36||(!t.safeStep(e,sign(dx))&&Math.abs(dx)>40))||this.jumpCd>0||time<this.nextPath||budget.remaining<=0)return false;
    this.nextPath=time+.42;budget.remaining--;
    const c=plan(e,t,f,tx,ty);if(!c)return false;
    const [vx,vy,drop]=c;this.motion={vx,start:feet(e),drop,air:false,elapsed:0};e.vx=vx;e.vy=vy;e.ground=false;this.jumpCd=Math.max(this.jumpCd,.85);this.drop=drop;return true;
  }
  reset(){this.motion=null;this.drop=false}
}
