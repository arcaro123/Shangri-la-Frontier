import {fitSpikePlate,staggerRepeatedDecks} from './hazard-clearance';
import {mainHazardLane} from './hazard-lanes';
import {placeWeaponPillars} from '../chest-choice';
import {placeExitKey} from './exit-key';
import {Journey,schedule} from '../../campaign/journey';
import {finishFeatures,placeFeatures} from './features';
import {hasBiomeShape,type Feature,type Landmark,type Point,type Region,type RouteLayout,type Spawn} from '../region';
import type {Site} from '../sites';
import {anchor,galleries,vault} from './galleries';
import {layout} from './layout';
import {addLoops} from './loops';
import {populate} from './populate';
import {Room,important,px,range,tile,type Rules} from './room';
import {WorldRandom} from './random';
import {markTerritorial} from './territory';
import {ambushBudget,treasureBudget} from './treasure-budget';
import {routeSites} from './route-sites';

const {abs,min}=Math;
function mount(r:Room,o:Landmark,used:Set<string>){
  const tx=tile(o.x),ty=tile(o.y)-1;
  for(let distance=2;distance<30;distance++)for(const side of [-1,1]){
    const wall=tx+side*distance,face=wall-side;
    if(wall<1||wall>=r.w-1)continue;
    if(![ty-1,ty].every(y=>r.tile(wall,y)==='#'&&r.tile(face,y)==='.'&&!r.doors.has(y*r.w+wall)))continue;
    if(!range(distance,min(tx,face)).every(x=>r.tile(x,ty)==='.'))continue;
    const x=(wall+Number(side<0))*32,key=[x,o.y,-side].join('/');
    if(used.has(key))continue;
    if(r.marks.some(m=>important(m)&&abs(m.x-x)<96&&abs(m.y-o.y)<96&&(m.x!==o.x||m.y!==o.y)))continue;
    if(abs(r.start[0]-x)<160&&abs(r.start[1]-o.y)<96||abs(r.portal[0]-x)<128&&abs(r.portal[1]-o.y)<96)continue;
    used.add(key);
    return {...o,x,dir:-side,phase:0};
  }
  return {...o,id:'retired'};
}

function flora(r:Room){
  const occupied=new Set<number>();
  for(const [,x,y,where] of r.decor)if(where==='floor')occupied.add(tile(x)+tile(y)*r.w);
  const protect=r.marks.filter(m=>m.kind!=='enemy').map(o=>[tile(o.x),tile(o.y)]);
  for(let y=2;y<r.h-1;y++)for(let x=2;x<r.w-2;x++){
    if(r.tile(x,y)!=='#'||r.tile(x,y-1)!=='.'||occupied.has(y*r.w+x))continue;
    const theme=r.theme(x),table=r.rules.flora[theme];
    const hash=(Math.imul(x,73856093)^Math.imul(y,19349663))>>>0;
    if(hash%100>=(['coves','panta','exterior'].includes(theme)?38:14))continue;
    if(r.secrets.some(({bounds:[a,b,w,h]})=>x>=a&&x<a+w&&y-1>=b&&y-1<b+h))continue;
    if(protect.some(([a,b])=>abs(a-x)<=2&&abs(b-y)<=1))continue;
    const space=r.tile(x,y-2)==='.',name=table[hash%17===0&&space?3:hash%3];
    if(!name)continue;
    const [w,h]=r.rules.floraSizes[theme][name];
    if(w<=32&&(h<=32||space))r.decor.push([name,px(x),y*32,'floor',theme]);
  }
}

function sites(r:Room,objects:Landmark[]){
  const rng=new WorldRandom(r.seed*104729+r.id*8191);
  const candidates:Point[]=[],states:Site[]=[];
  const traps=objects.filter(o=>o.kind==='trap');
  for(let ty=3;ty<r.h-1;ty++)for(let tx=3;tx<r.w-3;tx+=3){
    if(r.tile(tx,ty)!=='#'||r.tile(tx,ty-1)!=='.'||!r.flat(tx,ty,2)||r.theme(tx)==='exterior')continue;
    const x=px(tx),y=ty*32;
    if(r.marks.some(m=>abs(m.x-x)<175&&abs(m.y-y)<145))continue;
    if(r.climbs.some(l=>abs(l.x-x)<170&&l.high-96<=y&&y<=l.low+96))continue;
    if(r.lifts.some(l=>abs(l.x-x)<170&&l.high-96<=y&&y<=l.low+96))continue;
    if(traps.some(t=>abs(t.x-x)<150&&abs(t.y-y)<120))continue;
    if(abs(r.portal[0]-x)<170&&abs(r.portal[1]-y)<150)continue;
    if(r.arenas.some(a=>a.kind==='boss'&&a.left!-100<=x&&x<=a.right!+100&&abs(y-a.y)<420))continue;
    candidates.push([tx,ty]);
  }
  for(const [tx,ty] of rng.shuffle(candidates)){
    const x=px(tx),y=ty*32;
    if(states.some(s=>abs(x-s.x)<330&&abs(y-s.y)<220))continue;
    states.push({...r.chart.site,key:[r.seed,r.id,tx,ty].join(':'),theme:r.chart.theme,x,y,delay:1.5+rng.random()*2});
    if(states.length===3)break;
  }
  return states;
}

export const maxSeed=0xffffffff;
export const spawnKeys=new WeakMap<Landmark,number>();
type RegionProgress={stage?:number;events?:{kind:string;x:number;y:number;prop:string}[]};
export function generateRegion(rules:Rules,id:number,seed:number,journey=new Journey(rules.campaign),routeLayout:RouteLayout='classic',
  progress:RegionProgress={}):Region{
  if(!Number.isInteger(id)||!rules.charts[id]||!Number.isInteger(seed)||seed<0||seed>maxSeed)
    throw Error('Bioma o llavor fora de rang');
  const r=new Room(rules,id,seed,routeLayout);
  const nodes=layout(r);
  populate(r,nodes);
  anchor(r);
  vault(r);
  const plan=placeFeatures(r);
  const events=progress.events
    ?progress.events.map(o=>({...o,key:o.kind+':0',effect:'event',name:journey.data.scenes[o.kind].title}))
    :schedule(seed,id,journey,plan.storySpots,plan.candidates,plan.features);
  if(journey.free&&!progress.events){
    // Put a real travelling NPC on a navigable main corridor, never on a
    // side-route reward or the chest/arena footprints already reserved.
    const extra=plan.candidates.filter(([x,y])=>r.paths.some(p=>p.kind==='tunnel'&&!p.optional&&
      p.cols.some((col,i)=>col===tile(x)&&p.floors[i]===tile(y))))
      .filter(([x,y])=>[...plan.features,...events].every(o=>abs(o.x-x)>170||abs(o.y-y)>100));
    const middle=(r.start[0]+r.portal[0])/2;
    const point=extra.sort((a,b)=>abs(a[0]-middle)-abs(b[0]-middle))[0]??plan.storySpots[0]??
      plan.candidates.find(([x,y])=>plan.features.every(o=>abs(o.x-x)>170||abs(o.y-y)>100));
    if(point){
      const walkers=Object.keys(journey.data.scenes).filter(k=>journey.data.scenes[k].npc);
      const kind=walkers[(seed+id)%walkers.length];
      if(kind){
        const [x,y]=point,where=events.findIndex(o=>o.x===x&&o.y===y);
        const npc:Feature={x,y,kind,key:kind+':0',name:journey.data.scenes[kind].title,prop:'grave',effect:'event'};
        const same=events.findIndex(o=>o.kind===kind);
        if(same>=0&&same!==where)events.splice(same,1);
        const exact=events.findIndex(o=>o.x===x&&o.y===y);
        if(exact>=0)events[exact]=npc;else events.unshift(npc);
      }
    }
  }
  galleries(r);
  if(routeLayout==='branched'||routeLayout==='lateral'||routeLayout==='graded'||r.compact)addLoops(r);
  staggerRepeatedDecks(r);
  for(const prop of r.decor)prop[4]=r.theme(tile(prop[1]));
  flora(r);

  const objects:Landmark[]=[],enemies:Spawn[]=[],used=new Set<string>();
  r.marks.forEach((m,key)=>{
    if(m.kind==='enemy'){
      const actor=r.fit(m.monster,m.x,m.y);
      if(actor)enemies.push({...actor,key});
    }else{
      const object=m.kind==='trap'&&m.id==='dart'?mount(r,m,used):
        m.kind==='trap'&&m.id==='spikes'&&hasBiomeShape(r.routeLayout)?fitSpikePlate(r,m):m;
      spawnKeys.set(object,key);objects.push(object);
    }
  });
  for(const {kind,left,right,y,wave,reward,name,ceiling} of r.arenas){
    if(kind==='ambush')objects.push({kind,x:(left!+right!)/2,y,left,right,wave,reward,name,...(ceiling!==undefined?{ceiling}:{})});
  }
  objects.push(...r.lore,{kind:'portal',x:r.portal[0],y:r.portal[1]});
  finishFeatures(r,plan,enemies);
  markTerritorial(r,enemies,objects);
  const {w,h,chart,start,portal,lifts,secrets,points,edges,main,decor,torches,mystery}=r;
  const result:Region={id,seed,w,h,name:chart.name,theme:chart.theme,next:chart.next.slice(),grid:r.rows.map(row=>row.join('')),
    start,portal,exitKey:placeExitKey(r,objects),lifts,secrets,points,edges,main,objects,enemies,decor,torches,mystery,features:plan.features,events,storySpots:plan.storySpots,sites:sites(r,objects)};
  if(routeLayout!=='classic'){result.routeLayout=routeLayout;result.climbs=r.climbs}
  if(r.biomeRooms.length)result.biomeRooms=r.biomeRooms;
  if(routeLayout==='branched'||routeLayout==='lateral'||routeLayout==='graded'||r.compact)result.branches=r.branches;
  if(r.exterior)result.exterior=r.exterior;
  if(r.gallery)result.gallery=r.gallery;
  mainHazardLane(r,result);
  if(routeLayout.startsWith('compact-flat-biome')){
    const stage=progress.stage??(journey.home?journey.completed.size:undefined);
    ambushBudget(r,result,stage);placeWeaponPillars(result);treasureBudget(r,result,stage);
  }
  result.sites?.push(...routeSites(r,result));
  return result;
}
