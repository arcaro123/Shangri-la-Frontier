/** Native coordinates. Terrain, secret bounds, torches and route nodes are in
 * tiles. Actor and object positions use the centre of their feet in pixels. */
import type {EnemySize} from '../core/types';
import type {Site} from './sites';
export type Point=[number,number];
export type Lift={x:number;high:number;low:number;stops:number[];ladder?:boolean};
export type Secret={mouth:Point;bounds:[number,number,number,number]};
export type Landmark={kind:'chest'|'bench'|'heart'|'trap'|'boss'|'portal'|'lore'|'ambush';x:number;y:number;id?:string;name?:string;left?:number;right?:number;phase?:number;dir?:number;wave?:Spawn[];reward?:{kind:string;n?:number;id?:string;curse?:boolean;vortex_gallery?:boolean;vortex_annex?:boolean;vault_guard?:number;guard?:Point}};
export type Spawn={id:string;x:number;y:number;size:EnemySize;elite:boolean;level:number;key?:number};
export interface Region{
  id:number;seed:number;name:string;theme:string;w:number;h:number;grid:string[];
  start:Point;portal:Point;next:number[];lifts:Lift[];secrets:Secret[];
  main:string[];points:Record<string,Point>;edges:[string,string][];
  objects:Landmark[];enemies:Spawn[];torches:Point[];
  decor:[string,number,number,string,string][];
  exterior?:[number,number];
  sites?:Site[];
  mystery?:{title:string;symbols:string[];rule:string;answer:number[];clue:string;story:string;spawn?:Point};
}
export const TILE=32;

export const seeds=[31749,31750,31751];
export function regionChoice(query:URLSearchParams){
  const level=query.get('mon');
  if(query.has('bench')||!level||!/^[0-7]$/.test(level))return;
  const seed=Number(query.get('llavor'));
  return {id:Number(level),seed:seeds.includes(seed)?seed:seeds[0]};
}
export async function readRegion(id:number,seed:number){
  const res=await fetch(import.meta.env.BASE_URL+'fixture/world/'+seed+'-'+id+'.json');
  if(!res.ok)throw Error('Mapa no disponible');
  const r:Region=await res.json();
  if(r.id!==id||r.seed!==seed||r.grid.length!==r.h||r.grid.some(line=>line.length!==r.w))throw Error('Mapa incomplet');
  return r;
}
export function travelURL(current:string,id?:number,seed=seeds[0],visited:number[]=[]){
  const url=new URL(current),q=url.searchParams;
  for(const key of ['bestiari','duel','mida','aspecte','elit','parella','guardia','fase','pols','bioma','mon','llavor','ruta','capture'])q.delete(key);
  if(id!==undefined){
    q.set('mon',String(id));q.set('llavor',String(seed));
    if(visited.length)q.set('ruta',visited.join(','));
  }
  return url.href;
}
