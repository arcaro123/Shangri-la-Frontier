import {TILE,type ExitKey,type Landmark} from '../region';
import {inSecret} from '../secret-room';
import {px,type Room} from './room';

/** Select a side of a room the player can already reach. The path from the
 * main waypoint to the key has a continuous floor and two tiles of headroom.
 * No secret, platform trick, timed gate or inventory space is required. */
export function placeExitKey(r:Room,objects:Landmark[]):ExitKey|undefined {
  if(r.id!==0)return;
  const node=r.main[0],[tx,ty]=r.points[node],y=ty*TILE;
  const direction=Math.sign(r.points[r.main[1]][0]-tx)||1;
  for(const delta of [3,2,4,1,-2,0]){
    const off=delta*direction,col=tx+off,x=px(col);
    if(!r.flat(col,ty,1))continue;
    if(!Array.from({length:Math.abs(off)+1},(_,i)=>tx+i*Math.sign(off)).every(c=>r.flat(c,ty,0)))continue;
    if(objects.some(o=>Math.abs(o.x-x)<39&&Math.abs(o.y-y)<55))continue;
    if(r.secrets.some(s=>inSecret(s,col,ty-1)))continue;
    return {x,y,node};
  }
  const [x,startY]=r.start;
  return {x,y:startY,node};
}
