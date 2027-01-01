import {clamp} from '../core/types';
import type {Body,Tiles} from '../physics/tiles';
import type {Arena} from '../world/arena';
import type {Enemy} from './enemy';

export function fieldAttackStage(e:Enemy,a?:Arena){
  return a?.enemyPolish&&!e.spec.boss?Math.max(0,Math.min(7,a.f.enemyTactics??0)):0;
}

type ArenaAccess=Pick<Arena,'tiles'|'f'>;
const step=1/30;
const feet=(e:Body)=>e.y+e.h;

/** Read the same collision as the real leap, without moving the enemy or
 * making a projectile. Work is bounded and used only when ready to commit. */
export function jumpLanding(e:Enemy,a:ArenaAccess,vx:number,vy:number){
  const b:Body={x:e.x,y:e.y,w:e.w,h:e.h,vx,vy,ground:false,prevX:e.x,prevY:e.y,
    stepUp:false,flying:false,safePosition:[e.x,e.y]};
  const bounds=e.encounterBounds;
  for(let i=0;i<42;i++){
    b.vy=Math.min(a.f.maxFall,b.vy+a.f.gravity*step);
    a.tiles.move(b,step);
    if(b.hitWall||b.hitCeiling||feet(b)>feet(e)+54||
      bounds&&(b.x<bounds.left||b.x+b.w>bounds.right||b.y<bounds.top))return null;
    if(b.ground)return {x:b.x+b.w/2,y:feet(b)};
  }
  return null;
}

type OgreMove={kind:'swing'}|{kind:'jump';vx:number};
export function chooseOgreAttack(e:Enemy,a:Arena,stage:number):OgreMove|null{
  const {p,tiles}=a,dx=p.cx-e.cx,delta=Math.abs(dx),dy=feet(p)-feet(e);
  const direction=dx<0?-1:1;
  // A nimble swing is worthwhile when bodies overlap the same lane. Do not
  // waste the jump cooldown trying to jump at someone within the swing.
  if(delta<=e.w*.15+64+p.w*.5+2&&dy>=-80&&dy<=14)return {kind:'swing'};
  if(e.ogreJumpCooldown>0||delta<75||delta>255||dy>44||dy< -80)return null;
  const guess=p.cx+(stage>=4?clamp(p.vx*.12,-20,20):0);
  const target=tiles.clear(e.cx,e.cy,guess,p.cy)&&direction*(guess-e.cx)>0?guess:p.cx;
  const vx=clamp((target-e.cx)/.67,-280,280);
  const landing=jumpLanding(e,a,vx,-640);
  if(!landing||Math.abs(landing.x-target)>e.w*.68+14||
     feet(p)-landing.y>12||feet(p)-landing.y< -62)return null;
  return {kind:'jump',vx};
}

/** Minotaur can overrun the target and still hit a wall. It only avoids
 * charges where the lane to the player is already broken or blocked. */
export function clearChargeLane(e:Enemy,p:Body,tiles:Tiles,dir:number){
  const delta=(p.x+p.w/2-e.cx)*dir;
  if(delta<=0||Math.abs(feet(p)-feet(e))>24)return false;
  const end=Math.min(380,Math.max(0,delta-Math.max(13,e.w*.38)));
  for(let offset=Math.min(end,12);offset<=end;offset=Math.min(end,offset+12)){
    const x=e.x+offset*dir,y=feet(e)+4;
    if(!tiles.fits(e,x,e.y))return false;
    const c=tiles.tile(Math.floor((x+e.w/2+dir*Math.min(9,e.w*.2))/tiles.size),Math.floor(y/tiles.size));
    if(c!=='#'&&c!=='=')return false;
    if(offset===end)break;
  }
  return true;
}

/** One tactical step to gain a firing lane when a pillar blocks the archer.
 * The archer needs visible progress around the obstruction and doesn't peek
 * over a ledge or aim through a wall. */
export function archerPeek(e:Enemy,p:Body,tiles:Tiles){
  const dx=p.x+p.w/2-e.cx,dy=p.y+p.h/2-e.cy,dir=dx<0?-1:1;
  if(!e.ground||Math.abs(dx)<136||Math.abs(dx)>440||Math.abs(dy)>122||
     e.alert<=0||!tiles.safeStep(e,dir))return 0;
  const x=e.cx+dir*22;
  return tiles.fits(e,e.x+dir*22,e.y)&&tiles.clear(x,e.cy,p.x+p.w/2,p.y+p.h/2)?dir:0;
}
