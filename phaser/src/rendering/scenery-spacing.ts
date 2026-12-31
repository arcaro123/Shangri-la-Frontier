import {cartLampFloor,cartLamps,trackHeight,type BiomeHazard} from '../world/biome-hazards';
import type {Region} from '../world/region';

export type SceneryFootprint={left:number;right:number;top:number;bottom:number};
export const SCENERY_GAP=16;
export const SMALL_GAP=8;
const BUCKET=128;
export const sceneryBox=(x:number,y:number,half:number,height:number):SceneryFootprint=>
  ({left:x-half,right:x+half,top:y-height,bottom:y});

export function sceneryOverlaps(a:SceneryFootprint,b:SceneryFootprint,gap=SCENERY_GAP){
  return a.left<b.right+gap&&a.right>b.left-gap&&a.top<b.bottom+gap&&a.bottom>b.top-gap;
}

// Two half-offset windows on each axis keep the balance stable while
// scrolling across a boundary. Small growth counts less than a wall tableau.
export const VIEW_BUDGET=10;
const VIEW_W=640,VIEW_H=360;
function viewKeys(b:SceneryFootprint){
  const x=(b.left+b.right)/2,y=(b.top+b.bottom)/2;
  return Array.from({length:4},(_,i)=>
    i+':'+Math.floor((x+(i%2)*VIEW_W/2)/VIEW_W)+':'+Math.floor((y+(i>>1)*VIEW_H/2)/VIEW_H));
}
/** One placement index for all scenery layers. Hard/map features are
 * reserved first. Background art can move or be omitted, never gameplay. */
export class ScenerySpacing{
  private readonly bins=new Map<number,SceneryFootprint[]>();
  readonly placed:SceneryFootprint[]=[];
  private readonly dress=new Map<string,number>();
  readonly accents:{box:SceneryFootprint;weight:number}[]=[];
  addAccent(box:SceneryFootprint,weight:number,gap=SCENERY_GAP){
    if(!this.fitsAccent(box,weight,gap))return false;
    this.reserve(box);this.accents.push({box,weight});
    for(const k of viewKeys(box))this.dress.set(k,(this.dress.get(k)??0)+weight);
    return true;
  }
  fitsAccent(box:SceneryFootprint,weight:number,gap=SCENERY_GAP){
    return this.clear(box,gap)&&viewKeys(box).every(k=>(this.dress.get(k)??0)+weight<=VIEW_BUDGET);
  }
  /** Used by lighter fillers to find quiet areas before picking a variant. */
  density(box:SceneryFootprint){
    return Math.max(...viewKeys(box).map(k=>this.dress.get(k)??0));
  }
  constructor(boxes:readonly SceneryFootprint[]=[]){for(const b of boxes)this.reserve(b)}
  reserve(b:SceneryFootprint){
    for(let i=Math.floor(b.left/BUCKET);i<=Math.floor(b.right/BUCKET);i++){
      const bin=this.bins.get(i);
      if(bin)bin.push(b);
      else this.bins.set(i,[b]);
    }
    this.placed.push(b);
  }
  clear(b:SceneryFootprint,gap=SCENERY_GAP,shared?:ReadonlySet<SceneryFootprint>){
    for(let i=Math.floor((b.left-gap)/BUCKET);i<=Math.floor((b.right+gap)/BUCKET);i++)
      if(this.bins.get(i)?.some(o=>!shared?.has(o)&&sceneryOverlaps(b,o,gap)))return false;
    return true;
  }
  try(b:SceneryFootprint,gap=SCENERY_GAP,shared?:ReadonlySet<SceneryFootprint>){if(!this.clear(b,gap,shared))return false;this.reserve(b);return true}
}

export function hazardScenery(o:BiomeHazard):SceneryFootprint[]{
  if(o.kind==='boulder')return [sceneryBox(o.x,o.y,41,78)];
  if(o.kind==='cart'){
    const tr=o.track;
    if(!tr)return [sceneryBox(o.x,o.y,32,63)];
    const mouths=tr.tunnels?[tr.start,tr.end].map(x=>sceneryBox(x,trackHeight(tr,x),34,65)):[sceneryBox(o.x,o.y,32,63)];
    const signals=tr.tunnels?cartLamps(tr).map(x=>sceneryBox(x,cartLampFloor(tr,x),11,61)):[];
    const lo=Math.min(tr.start,tr.end)-13,hi=Math.max(tr.start,tr.end)+15;
    const profile:SceneryFootprint[]=[];
    for(let x=lo;x<hi;x+=32){
      const right=Math.min(x+32,hi),px=[x,(x+right)/2,right];
      const rail=px.map(u=>trackHeight(tr,u)),floor=px.map(u=>cartLampFloor(tr,u));
      profile.push({left:x,right,top:Math.min(...rail)-11,bottom:Math.max(...rail,...floor)+1});
    }
    return [...mouths,...signals,...profile];
  }
  if(o.kind==='pendulum'){
    // The full swing, not the current frame. The floor beneath isn't occupied.
    const len=o.y-o.roof-26,r=Math.ceil(Math.sin(.69)*len)+24;
    return [{left:o.x-r,right:o.x+r,top:o.roof-5,bottom:o.y-5}];
  }
  if(o.kind==='crystal')return [{left:o.x-o.size*.6-3,right:o.x+o.size*.6+3,top:o.roof-3,bottom:o.roof+o.size+2}];
  if(o.kind==='dark')return [sceneryBox(o.x-o.span+14,o.y,12,44)];
  if(o.kind==='acid')return [sceneryBox(o.x,o.y+1,o.span/2+4,20)];
  return [];
}

/** Sites brush a larger area than their floor icon. Keep the whole cue
 * clear, but do not carve out or blacken the continuous base material. */
export function siteScenery(site:{x:number;y:number;mechanic?:string}):SceneryFootprint{
  if(site.mechanic==='restorative'||site.mechanic==='focus'||site.mechanic==='supply')
    return sceneryBox(site.x,site.y+2,26,52);
  return sceneryBox(site.x,site.y+2,site.mechanic?77:74,site.mechanic?105:65);
}

export function fieldReservations(r:Region,hazards:readonly BiomeHazard[]=[]){
  const boxes=[...hazards.flatMap(hazardScenery),...(r.sites??[]).map(site=>siteScenery(site))];
  for(const o of r.objects){
    if(o.kind==='portal')boxes.push(sceneryBox(o.x,o.y,89,190));
    else if(o.kind==='chest')boxes.push(sceneryBox(o.x,o.y+3,35,51));
    else if(o.kind==='bench')boxes.push(sceneryBox(o.x,o.y+4,28,51));
    else if(o.kind==='lore'||o.kind==='heart')boxes.push(sceneryBox(o.x,o.y+2,29,60));
    else if(o.kind==='trap')boxes.push(sceneryBox(o.x,o.y+4,21,o.id==='dart'?54:28));
  }
  for(const p of [...(r.events??[]),...(r.features??[])])boxes.push(sceneryBox(p.x,p.y+2,48,100));
  if(r.exitKey)boxes.push(sceneryBox(r.exitKey.x,r.exitKey.y+2,30,63));
  for(const l of r.lifts)boxes.push({left:l.x-67,right:l.x+67,top:l.high-54,bottom:l.low+18});
  if(r.gallery)boxes.push({left:r.gallery.lo*32,right:r.gallery.hi*32,top:r.gallery.floor*32-198,bottom:r.gallery.floor*32});
  return boxes;
}
