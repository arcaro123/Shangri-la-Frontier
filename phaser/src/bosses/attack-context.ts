import {clamp,type Box} from '../core/types';
import type {Situation} from './adaptive';

type PlayerTrack=Box&{ground?:boolean;vx?:number;vy?:number};
type CombatSpace={left:number;right:number;floor:number;clear?:(ax:number,ay:number,bx:number,by:number)=>boolean};

/** Information a guardian could see when it decides to begin a telegraph.
 * No pending input, roll invulnerability, player kit, or future position. */
export function observeAttack(enemy:Box,player:PlayerTrack,room:CombatSpace):Situation{
  const x=enemy.x+enemy.w/2,y=enemy.y+enemy.h*.48;
  const px=player.x+player.w/2,py=player.y+player.h*.45,dir=px<x?-1:1;
  const runway=dir>0?room.right-enemy.x-enemy.w:enemy.x-room.left;
  const distance=Math.abs(px-x);
  const ahead=clamp(x+dir*Math.min(148,Math.max(0,runway)),room.left+1,room.right-1);
  const groundLane=room.clear?.(x,enemy.y+enemy.h-22,ahead,enemy.y+enemy.h-22)??true;
  const headroom=room.clear?.(x,enemy.y+4,x,enemy.y-106)??true;
  return {distance,nearWall:Math.min(enemy.x-room.left,room.right-enemy.x-enemy.w)<90,
    playerAirborne:player.ground===false&&player.y+player.h<room.floor-54,
    observed:{
      height:Math.max(0,room.floor-player.y-player.h),vertical:py-y,runway:Math.max(0,runway),groundLane,headroom,
      openShot:room.clear?.(x+dir*Math.min(26,enemy.w*.22),y,px,py)??true,
      drift:clamp((player.vx??0)*dir,-315,315),descending:player.ground===false&&(player.vy??0)>95,
    }};
}
