import {TILE,type Point,type Region} from './region';

export const wallFallTime=.92;
export const wallOpensAt=.48;
export const kingWallHits=3;
export type KingPassage={x:number;floor:number;width:number;height:number;exitX:number;boss:number};
export const lastCaveExit='king-cave-exit';

/** The final arena always gets a right-hand escape, including mirrored
 * routes whose previous portal was on the left. Keep landmark indexes. */
export function prepareKingPassage(region:Region):Region{
  const boss=region.objects.findIndex(o=>o.kind==='boss'&&o.id==='KingBoss');
  const portal=region.objects.findIndex(o=>o.kind==='portal');
  if(region.id!==5||region.ascent!==undefined||boss<0||portal<0)return region;
  const king=region.objects[boss],right=king.right!;
  const floor=Math.round(king.y/TILE)*TILE;
  const edge=Math.min(Math.floor(right/TILE),region.w-8);
  const x=edge*TILE,width=2*TILE,exitX=x+2.75*TILE;
  const exit:Point=[exitX,floor];
  const grid=region.grid.slice(),fy=floor/TILE;
  // A walkable rock shelf behind the temporary wall. Only these few
  // columns move; the arena, ceiling, approach and loot positions stay put.
  const a=edge,b=Math.min(region.w-1,edge+13);
  for(let y=Math.max(2,fy-7);y<=fy+1&&y<grid.length;y++){
    const row=grid[y];grid[y]=row.slice(0,a)+(y<fy?'.':'#').repeat(b-a)+row.slice(b);
  }
  // The permanent upper rampart is not destructible or jumpable.
  for(let y=Math.max(1,Math.floor((king.ceiling??floor-18*TILE)/TILE));y<fy-7;y++){
    grid[y]=grid[y].slice(0,edge)+'##'+grid[y].slice(edge+2);
  }
  const objects=region.objects.slice();
  objects[portal]={...objects[portal],id:lastCaveExit,x:exitX,y:floor};
  return {...region,grid,portal:exit,objects,
    points:{...region.points,portal:[Math.floor(exitX/TILE),fy]},
    kingPassage:{x,floor,width,height:7*TILE,exitX,boss}};
}
