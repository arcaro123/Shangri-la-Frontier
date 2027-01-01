import type {Point,Region} from '../world/region';

export type Bounds={x0:number;y0:number;x1:number;y1:number};
export type Edge=[number,number,number,number];
export type Zone={x:number;y:number;rx:number;ry:number;type:'haven'|'danger'|'exit'};
export function chartShape(r:Pick<Region,'w'|'h'|'grid'>,seen:(x:number,y:number)=>boolean,zones:readonly Zone[]){
  const fills:Record<'route'|Zone['type'],Edge[]>={route:[],haven:[],danger:[],exit:[]};
  const walls:Edge[]=[],frontier:Edge[]=[],decks:Edge[]=[],hazards:Edge[]=[];
  const bounds={x0:r.w,y0:r.h,x1:0,y1:0};
  const rock=(x:number,y:number)=>(r.grid[y]?.[x]??'#')==='#';
  const fog=(x:number,y:number)=>x>=0&&y>=0&&x<r.w&&y<r.h&&!seen(x,y);
  const known=(x:number,y:number)=>!rock(x,y)&&!fog(x,y);
  const style=(x:number,y:number)=>zones.find(z=>Math.abs(x+.5-z.x)<=z.rx&&Math.abs(y+.5-z.y)<=z.ry)?.type??'route';
  const add=(edge:Edge,x:number,y:number)=>{if(fog(x,y))frontier.push(edge);else if(rock(x,y))walls.push(edge)};
  for(let y=0;y<r.h;y++){
    let start=-1,previous:keyof typeof fills='route';
    for(let x=0;x<=r.w;x++){
      const shown=x<r.w&&known(x,y),type=shown?style(x,y):'route';
      if(start!==-1&&(!shown||type!==previous)){fills[previous].push([start,y,x,y+1]);start=-1}
      if(!shown)continue;
      if(start===-1){start=x;previous=type}
      bounds.x0=Math.min(bounds.x0,x);bounds.y0=Math.min(bounds.y0,y);
      bounds.x1=Math.max(bounds.x1,x+1);bounds.y1=Math.max(bounds.y1,y+1);
      add([x,y,x+1,y],x,y-1);
      add([x,y+1,x+1,y+1],x,y+1);
      add([x,y,x,y+1],x-1,y);
      add([x+1,y,x+1,y+1],x+1,y);
      if(r.grid[y][x]==='=')decks.push([x,y,x+1,y]);
      if(r.grid[y][x]==='S')hazards.push([x,y,x+1,y+1]);
    }
  }
  return {fills,walls,frontier,decks,hazards,bounds:bounds.x1>bounds.x0?bounds:undefined};
}

export function overviewFrame(w:number,h:number,b:Bounds|undefined,fallback:Point){
  if(!b)return {x:fallback[0],y:fallback[1],scale:1};
  const ww=b.x1-b.x0,hh=b.y1-b.y0;
  // Fit all surveyed corridors, never the full undiscovered biome. Cap the
  // magnification so finding a single room doesn't fill the entire screen.
  return {x:(b.x0+b.x1)/2,y:(b.y0+b.y1)/2,scale:Math.min(5,w*.81/Math.max(1,ww),h*.77/Math.max(1,hh))};
}

/** Keep a reachable island of the chart on screen even after a huge drag.
 * Unknown land never extends the panning limits. */
export function clampChartCenter([x,y]:Point,b:Bounds|undefined,fallback:Point):Point{
  if(!b)return fallback;
  return [Math.max(b.x0,Math.min(x,b.x1)),Math.max(b.y0,Math.min(y,b.y1))];
}

/** Screen-only offset; the tether still points at the exact map cell. */
export function separatePin([x,y]:Point,occupied:readonly Point[],w:number,h:number,important:boolean):Point|undefined{
  const inset=11;
  const inside=(a:number,b:number)=>a>=inset&&a<=w-inset&&b>=inset&&b<=h-inset;
  const open=(a:number,b:number)=>inside(a,b)&&occupied.every(([px,py])=>(a-px)**2+(b-py)**2>=21**2);
  if(open(x,y))return [x,y];
  if(!important||w<2*inset||h<2*inset)return;
  x=Math.max(inset,Math.min(w-inset,x));y=Math.max(inset,Math.min(h-inset,y));
  if(open(x,y))return [x,y];
  for(const [dx,dy] of [[21,0],[-21,0],[0,21],[0,-21],[16,16],[-16,16],[16,-16],[-16,-16]]){
    const a=x+dx,b=y+dy;if(open(a,b))return [a,b];
  }
}

/** In an overview one tile can be less than a screen pixel. Keep outlines
 * finer than the corridors so narrow explored paths don't turn into walls. */
export function chartStrokeWidths(scale:number){
  return {outer:Math.min(4.4,scale*1.18),wall:Math.min(2,scale*.54),
    deck:Math.min(2.2,scale*.55),edge:Math.min(1.25,scale*.4)};
}
