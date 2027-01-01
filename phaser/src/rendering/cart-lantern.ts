import {TILE} from '../world/region';
import {cartInsideMouth,trackHeight,type BiomeHazard} from '../world/biome-hazards';

export const cartLanternReach=154;
export type CartLantern={x:number;y:number;dir:number;tilt:number;power:number};
const ease=(n:number)=>{const a=Math.max(0,Math.min(1,n));return a*a*(3-2*a)};

/** The beam, glass and rail carriage all share the slope-attached emitter. */
export function cartLantern(o:BiomeHazard):CartLantern|undefined{
  const tr=o.track;
  if(o.kind!=='cart'||!tr||o.state!=='moving'||cartInsideMouth(o))return;
  const tilt=(trackHeight(tr,o.px+16)-trackHeight(tr,o.px-16))/32;
  const dir=o.dir<0?-1:1,dx=dir*24;
  const clearance=Math.min(Math.abs(o.px-tr.start),Math.abs(o.px-tr.end));
  const power=tr.tunnels?ease((clearance-19)/22):1;
  return {x:o.px+dx,y:o.py-31+dx*tilt,dir,tilt,power};
}

const blocks=(grid:readonly string[],x:number,y:number)=>{
  const cell=grid[y]?.[x];
  return cell===undefined||cell==='#'||cell==='=';
};

/** Supercover grid walk. An exact corner may not let a light leak between
 * two opaque tiles; the same terrain used by the world owns occlusion. */
export function lanternVisible(grid:readonly string[],ax:number,ay:number,bx:number,by:number){
  let x=Math.floor(ax/TILE),y=Math.floor(ay/TILE);
  const endX=Math.floor(bx/TILE),endY=Math.floor(by/TILE);
  const dx=bx-ax,dy=by-ay,sx=Math.sign(dx),sy=Math.sign(dy);
  const next=(at:number,d:number,cell:number,step:number)=>step?((cell+(step>0?1:0))*TILE-at)/d:Infinity;
  let tx=next(ax,dx,x,sx),ty=next(ay,dy,y,sy);
  const ix=Math.abs(TILE/dx),iy=Math.abs(TILE/dy);
  for(;!blocks(grid,x,y);){
    if(x===endX&&y===endY)return true;
    if(Math.abs(tx-ty)<1e-8){
      if(blocks(grid,x+sx,y)||blocks(grid,x,y+sy))return false;
      x+=sx;y+=sy;tx+=ix;ty+=iy;
    }else if(tx<ty){x+=sx;tx+=ix}else{y+=sy;ty+=iy}
  }
  return false;
}

export function cartLightAt(l:CartLantern,x:number,y:number,grid?:readonly string[]){
  if(l.power<=0)return 0;
  const dx=x-l.x,ax=dx*l.dir;
  if(ax>=cartLanternReach||ax<=-48||Math.abs(y-l.y)>170)return 0;
  const dy=y-l.y-dx*l.tilt*.65;
  const spread=dy<0?89:57;
  const falloff=1-Math.hypot(ax/(ax<0?48:cartLanternReach),dy/spread);
  return falloff>0&&(!grid||lanternVisible(grid,l.x,l.y,x,y))?l.power*ease(falloff):0;
}
