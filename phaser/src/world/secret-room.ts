import {hasFlatArenas,type Region,type Secret,type Landmark} from './region';
import type {Fixture} from '../core/types';
import type {Gear} from '../weapons/gear';

/** Curated to the biome. Rotate with the seed instead of consuming map/AI RNG. */
const armories=[
  ['espasa','estoc','daga'],['maca','ballesta','destral'],['fuet','bacul_veri','llanca'],['bacul_gel','katana','arc_llarg'],
  ['tom_llamps','guadanya','estoc'],['bacul_foc','espasa','tom_llamps'],['gran','maca','destral'],['llanca','ballesta','guadanya']
];
export function enhancedSecret(r:Region){return hasFlatArenas(r.routeLayout)&&r.id>=0&&!!r.mystery&&r.secrets.length>0}
/** Exact carved interior; overlapping portions of ordinary corridors stay visible. */
export function inSecret(room:Secret,x:number,y:number){
  const [a,b,w,h]=room.bounds;
  if(x<a||y<b||x>=a+w||y>=b+h)return false;
  return !room.areas||room.areas.some(([l,t,wide,high])=>x>=l&&y>=t&&x<l+wide&&y<t+high);
}

export const OFFER_STILL=.70;
export type SecretPad={x:number;y:number;gear:Gear};
const safeFeet=(r:Region,x:number,y:number)=>{
  const t=32,c=Math.floor(x/t),f=Math.floor(y/t);
  return r.grid[f]?.[c]==='#'&&[1,2,3].every(d=>r.grid[f-d]?.[c]==='.')&&
    r.secrets.some(s=>inSecret(s,x/t,(y-25)/t))&&
    !r.objects.some(o=>o.kind==='trap'&&Math.abs(o.x-x)<45&&Math.abs(o.y-y)<33);
};
export function secretPads(r:Region,f:Fixture,anchor:Landmark,unlocked=Object.keys(f.weapons)):SecretPad[]{
  // Near the pedestal, on existing reachable floor. Do not edit terrain or
  // consume the generator's draw order. Positions are stable on restored saves.
  const floor=Math.round(anchor.y/32);
  const pts=([-1,1] as const).map(dir=>{
    for(const a of [2,3,4,1])for(const v of [0,1,-1,2,-2]){
      const x=anchor.x+dir*a*32,y=(floor+v)*32;
      if(safeFeet(r,x,y))return {x,y};
    }
  });
  const primary=pts.filter((x):x is {x:number;y:number}=>!!x);
  if(primary.length<2){
    // A compact room without an annex still has the climbable seal corridor.
    for(const o of r.objects){
      if(o.kind!=='lore'||!o.id?.startsWith('stone')||!safeFeet(r,o.x,o.y))continue;
      if(primary.some(p=>Math.abs(p.x-o.x)<54))continue;
      primary.push({x:o.x,y:o.y});
      if(primary.length===2)break;
    }
  }
  if(!primary.length&&safeFeet(r,anchor.x,anchor.y))primary.push({x:anchor.x,y:anchor.y});
  const pool=armories[r.id]?.filter(id=>unlocked.includes(id)&&Object.hasOwn(f.weapons,id))??[];
  const rest=unlocked.filter(id=>!pool.includes(id)&&Object.hasOwn(f.weapons,id)).sort();
  const items=pool.length>=2?pool:[...pool,...rest];
  if(!items.length)return [];
  const start=(r.seed+r.id*31)%items.length;
  return primary.map((pos,i)=>({...pos,gear:{id:items[(start+i)%items.length],q:r.id>=4?2:1,mods:[],finish:i===0?2:3}}));
}
