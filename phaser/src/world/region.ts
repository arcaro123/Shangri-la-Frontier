import {assetURL} from '../core/assets';
/** Native coordinates. Terrain, secret bounds, torches and route nodes are in
 * tiles. Actor and object positions use the centre of their feet in pixels. */
import type {EnemySize,Exceptional} from '../core/types';
import {generateRegion,maxSeed} from './generation';
import {type Encounter,Journey} from '../campaign/journey';
import type {Site} from './sites';
import type {KingPassage} from './king-passage';
import type {AscentStage} from '../campaign/final-ascent';
export type Point=[number,number];
export type RouteLayout='classic'|'woven'|'branched'|'lateral'|'graded'|'compact'|'compact-alt'|'compact-flat'|'compact-flat-alt'|'compact-flat-biome'|'compact-flat-biome-alt';
export type MapVariant=1|2;
export const hasBiomeShape=(layout?:RouteLayout)=>layout==='compact-flat-biome'||layout==='compact-flat-biome-alt';
export const hasFlatArenas=(layout?:RouteLayout)=>layout==='compact-flat'||layout==='compact-flat-alt'||hasBiomeShape(layout);
export const isCompact=(layout?:RouteLayout)=>layout==='compact'||layout==='compact-alt'||hasFlatArenas(layout);
export const mapVariant=(layout?:RouteLayout):MapVariant=>layout==='compact-alt'||layout==='compact-flat-alt'||layout==='compact-flat-biome-alt'?2:1;
export const compactLayout=(variant:MapVariant):RouteLayout=>variant===2?'compact-flat-alt':'compact-flat';
export const biomeLayout=(variant:MapVariant):RouteLayout=>variant===2?'compact-flat-biome-alt':'compact-flat-biome';
export const campaignVariant=(seed:number,id:number):MapVariant=>(seed+id)%2?2:1;
export type RouteBranch={name:string;ends:[Point,Point];floor:Point[];tops:number[];chest:Point;shafts:Climb[]};
export type Climb={x:number;high:number;low:number;decks:Point[];bend?:number;routeX?:number};
export type Lift={x:number;high:number;low:number;stops:number[];ladder?:boolean};
export type SecretBounds=[number,number,number,number];
export type Secret={mouth:Point;bounds:SecretBounds;areas?:SecretBounds[]};
export type Landmark={kind:'chest'|'retired-cache'|'bench'|'heart'|'trap'|'boss'|'portal'|'lore'|'ambush';x:number;y:number;inactive?:true;id?:string;name?:string;left?:number;right?:number;ceiling?:number;phase?:number;dir?:number;wave?:Spawn[];reward?:{kind:string;n?:number;bonusEmbers?:number;expeditionCache?:true;id?:string;curse?:boolean;pillars?:{y:number;xs:[number,number,number]};vortex_gallery?:boolean;vortex_annex?:boolean;vault_guard?:number;guard?:Point}};
export type Spawn={id:string;x:number;y:number;size:EnemySize;elite:boolean;level:number;key?:number;w?:number;h?:number;variant?:Exceptional;neutral?:true};
export type Ruin={kind:string;name:string;biomes:number[];color:[number,number,number];description:string;lore:string;label:string;cost:number};
export type Discipline={id:'valor'|'arcana'|'ritme'|'guarda'|'flux';name:string;text:string};
export type Feature={key:string;kind:string;effect:string;name:string;prop:string;x:number;y:number;ruin?:Ruin;choices?:Discipline[];event?:Encounter};
export type BiomeRoom={x:number;y:number;half:number;top:number;index:number};
export type ExitKey={x:number;y:number;node:string};
export interface Region{
  id:number;seed:number;name:string;theme:string;w:number;h:number;grid:string[];
  exitKey?:ExitKey;
  ascent?:AscentStage;
  kingPassage?:KingPassage;
  /** Appended cache and optional encounter slots, for checkpoint indexes predating the new budget. */
  extraCacheSlots?:number;
  biomeRooms?:BiomeRoom[];
  mainHazard?:{start:number;end:number;ys:number[];dir:number;rail?:number[];shelf?:{x:number;y:number}};
  start:Point;portal:Point;next:number[];lifts:Lift[];secrets:Secret[];
  routeLayout?:RouteLayout;climbs?:Climb[];branches?:RouteBranch[];
  main:string[];points:Record<string,Point>;edges:[string,string][];
  objects:Landmark[];enemies:Spawn[];torches:Point[];
  decor:[string,number,number,string,string][];
  exterior?:[number,number];
  sites?:Site[];
  features?:Feature[];events?:Feature[];storySpots?:Point[];
  gallery?:{name:string;lo:number;hi:number;floor:number;landings:Point[];annex?:number};
  mystery?:{title:string;symbols:string[];rule:string;answer:number[];clue:string;story:string;spawn?:Point};
}
export const TILE=32;

export const seeds=[31749,31750,31751];
export function parseSeed(value:string|null){
  if(!value||!/^\d{1,10}$/.test(value))return;
  const seed=Number(value);
  return seed<=maxSeed?seed:undefined;
}
export function regionChoice(query:URLSearchParams){
  const level=query.get('mon');
  if(query.has('bench')||!level||!/^[0-7]$/.test(level))return;
  return {id:Number(level),seed:parseSeed(query.get('llavor'))??seeds[0],variant:query.get('tracat')==='2'?2 as const:1 as const};
}
export async function readRegion(id:number,seed:number,journey?:Journey,variant:MapVariant=1){
  const res=await fetch(assetURL('world/rules.json'));
  if(!res.ok)throw Error('No s’han pogut carregar les regles del món');
  const rules=await res.json();
  const path=journey??new Journey(rules.campaign);
  return {region:generateRegion(rules,id,seed,path,biomeLayout(variant)),path};
}
export function travelURL(current:string,id?:number,seed=seeds[0],visited:number[]=[],variant:MapVariant=1){
  const url=new URL(current),q=url.searchParams;
  for(const key of ['bestiari','duel','mida','aspecte','elit','parella','guardia','fase','pols','bioma','mon','llavor','ruta','capture','tracat'])q.delete(key);
  if(id!==undefined){
    q.set('mon',String(id));q.set('llavor',String(seed));
    if(variant===2)q.set('tracat','2');
    if(visited.length)q.set('ruta',visited.join(','));
  }
  if(!url.search)q.set('sala','1');
  return url.href;
}
