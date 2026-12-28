import {TILE,type ExitKey,type Landmark} from '../region';
import {inSecret} from '../secret-room';
import {px,type Room} from './room';
import {WorldRandom} from './random';

/** Select a side of a room the player can already reach. The path from the
 * main waypoint to the key has a continuous floor and two tiles of headroom.
 * No secret, platform trick, timed gate or inventory space is required. */
export function placeExitKey(r:Room,objects:Landmark[]):ExitKey {
  if(r.id===0){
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
  const end=r.main.length-r.chart.bosses.length;
  const rooms=r.main.slice(1,end);
  const rng=new WorldRandom((r.seed^Math.imul(r.id+1,0x6212e34f))>>>0);
  const order=[...rng.shuffle(rooms.filter(s=>s!==r.chart.rest)),r.chart.rest,r.main[0]];
  for(const clearance of [true,false]){
    for(const node of order){
      const [tx,ty]=r.points[node], y=ty*TILE;
      for(const off of clearance?rng.shuffle([5,-5,4,-4,3,-3]):[2,-2,1,-1,0]){
        const col=tx+off,x=px(col);
        if(!r.flat(col,ty,1))continue;
        if(!Array.from({length:Math.abs(off)+1},(_,i)=>tx+i*Math.sign(off)).every(c=>r.flat(c,ty,0)))continue;
        if(r.secrets.some(s=>inSecret(s,col,ty-1)))continue;
        if(r.arenas.some(a=>a.left!-32<=x&&x<=a.right!+32&&Math.abs(a.y-y)<100))continue;
        if(objects.some(o=>Math.abs(o.x-x)<(clearance?78:39)&&Math.abs(o.y-y)<55))continue;
        if(clearance&&r.nearShaft(x,y))continue;
        return {x,y,node};
      }
    }
  }
  // Start is carved as a fixed-height chamber, apart from its campfire
  // (six tiles to the left). Its centre is always a reachable fallback.
  const [x,y]=r.start;
  return {x,y,node:r.main[0]};
}
