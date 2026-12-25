import type {Campaign} from '../../campaign/journey';
import type {EnemySize} from '../../core/types';
import {hasFlatArenas,isCompact,mapVariant,type Climb,type Discipline,type Landmark,type Lift,type Point,type Region,type RouteBranch,type RouteLayout,type Ruin,type Secret,type Spawn} from '../region';
import type {Site} from '../sites';
import {WorldRandom} from './random';
import {secondCharts} from './second-charts';

type Body={id:string;w:number;h:number;size:EnemySize;elite:boolean;dx:number;dy:number;flying:boolean};
type Chart={
  main:string;branches:string[];rest:string;fight:string;secret:string;secret_dir:number;
  pitch:number;depth:number;theme:string;name:string;tier:number;next:number[];
  bosses:{id:string;name:string}[];arena:[number,number,[number,number,number][]];
  pool:Record<string,[string,EnemySize,number][]>;
  mystery:NonNullable<Region['mystery']>;site:Omit<Site,'key'|'x'|'y'|'theme'|'delay'>;
  gallery:string;galleryWeapons:string[];features:[string,string,string,string,number][];
};
export type Rules={
  campaign:Campaign;
  charts:Chart[];weights:[string,number][];bodies:Record<string,Body[]>;
  ruins:Ruin[];disciplines:Discipline[][];
  weapons:string[];skills:string[];names:Record<string,string>;
  decor:Record<string,[string,string,number][]>;dimensions:Record<string,Point|null>;
  flora:Record<string,(string|null)[]>;floraSizes:Record<string,Record<string,Point>>;
};
export type Segment={kind:string;cols:number[];floors:number[];tops:number[];optional:boolean};
export type Monster={tag:string;size:EnemySize;elite:boolean;level:number};
export type Mark=Landmark|{kind:'enemy';x:number;y:number;monster:Monster};
export type Chamber=Landmark & {x0:number;x1:number;roof:number};
export type Reward=NonNullable<Landmark['reward']>;
export const range=(length:number,first=0,step=1)=>Array.from({length},(_,i)=>first+i*step);
export const px=(tx:number)=>tx*32+16;
export const tile=(x:number)=>Math.floor(x/32);
export const important=(m:Mark)=>m.kind!=='enemy'&&m.kind!=='heart';

/** Construction uses tile coordinates until an object is placed. Keep the
 * entire native spawn order until the last pass (guarded chests use it). */
export class Room{
  readonly chart:Chart;
  readonly compact:boolean;
  readonly flatArenas:boolean;
  readonly rng:WorldRandom;
  readonly layout:WorldRandom;
  readonly main:string[];
  readonly points:Region['points']={};
  readonly edges:Region['edges']=[];
  readonly marks:Mark[]=[];
  readonly arenas:Chamber[]=[];
  readonly segments:Segment[]=[];
  readonly paths:Segment[]=[];
  readonly biomeRooms:NonNullable<Region['biomeRooms']>=[];
  readonly torches:Point[]=[];
  readonly secrets:Secret[]=[];
  readonly mystery:NonNullable<Region['mystery']>;
  readonly doors=new Set<number>();
  readonly lore:Landmark[]=[];
  lifts:Lift[]=[];
  readonly climbs:Climb[]=[];
  readonly branches:RouteBranch[]=[];
  decor:Region['decor']=[];
  gallery?:Region['gallery'];
  start:Point=[0,0];
  portal:Point=[0,0];
  exterior?:Point;
  rows:string[][]=[];
  w=0;h=0;
  constructor(readonly rules:Rules,readonly id:number,readonly seed:number,readonly routeLayout:RouteLayout='classic'){
    const original=rules.charts[id],alternate=mapVariant(routeLayout)===2?secondCharts[id]:undefined;
    this.chart=alternate?{...original,...alternate,branches:[...alternate.branches]}:original;
    this.compact=isCompact(routeLayout);
    this.flatArenas=hasFlatArenas(routeLayout);
    this.main=this.chart.main.split(' ');
    this.mystery={...this.chart.mystery};
    this.layout=new WorldRandom(seed*1093+id*79);
    this.rng=new WorldRandom(seed*977+id*131+5);
  }
  theme(x:number){return this.exterior&&x>=this.exterior[0]&&x<this.exterior[1]?'exterior':this.chart.theme}
  tile(x:number,y:number){return this.rows[y]?.[x]??'#'}
  dig(x:number,top:number,bottom:number,ch='.'){
    for(let y=top;y<bottom;y++)this.rows[y][x]=ch;
  }
  platform(x:number,y:number,length:number){this.rows[y].fill('=',x,x+length)}
  carve(kind:string,cols:number[],floors:number[],tops:number[],optional=false){
    for(let i=0;i<cols.length;i++)this.dig(cols[i],tops[i],floors[i]);
    const segment={kind,cols,floors,tops,optional};
    this.segments.push(segment);
    if(kind==='tunnel'||kind==='cavern')this.paths.push(segment);
  }
  reward(tx:number,fy:number,reward:Reward){
    const id=reward.id??reward.kind;
    const name=reward.kind==='cells'?reward.n+' brases':this.rules.names[id]??'Cofre';
    this.marks.push({kind:'chest',x:px(tx),y:fy*32,id,name,reward});
  }
  nearShaft(x:number,y:number,above=32){
    return [...this.lifts,...this.climbs].some(l=>Math.abs(x-l.x)<160&&l.high-above<=y&&y<=l.low+32);
  }
  flat(x:number,y:number,radius:number){
    for(let i=x-radius;i<=x+radius;i++){
      if(this.tile(i,y)!=='#'||this.tile(i,y-1)!=='.'||this.tile(i,y-2)!=='.')return false;
    }
    return true;
  }
  spots(x0:number,x1:number,y0:number,y1:number){
    const out:Point[]=[];
    for(let x=x0;x<x1;x++)for(let y=y0;y<y1;y++){
      if(this.tile(x,y)==='.'&&this.tile(x,y-1)==='.'&&this.tile(x,y-2)==='.'&&'#='.includes(this.tile(x,y+1)))out.push([x,y]);
    }
    return out;
  }
  segmentSpots(s:Segment,inset:number,extra=0){
    return this.spots(Math.min(...s.cols)+inset,Math.max(...s.cols)+1-inset,
      Math.min(...s.tops),Math.max(...s.floors)+1+extra);
  }
  fit(m:Monster,x:number,y:number):Spawn|undefined{
    // enemy_scale.apply varies the collision box with the original spawn.
    const b=this.rules.bodies[m.tag+'/'+m.size+'/'+Number(m.elite)][(3*x+y)%5];
    const clear=(cx:number,feet:number)=>{
      for(let ty=tile(feet-b.h);ty<Math.ceil(feet/32);ty++)
        for(let tx=tile(cx-b.w/2);tx<Math.ceil((cx+b.w/2)/32);tx++)
          if('#S'.includes(this.tile(tx,ty)))return false;
      return true;
    };
    const actor=(x:number,y:number)=>({id:b.id,size:b.size,elite:b.elite,level:m.level,x,y,w:b.w,h:b.h});
    if(clear(x+b.dx,y+b.dy))return actor(x+b.dx,y+b.dy);
    for(const dx of [0,-1,1,-2,2,-3,3,-4,4,-5,5])for(const dy of [0,-1,1,-2,2]){
      const cx=x+dx*32,feet=y+dy*32;
      if(!clear(cx,feet))continue;
      if((b.flying&&b.id!=='Spider')||[cx-b.w/2+2,cx+b.w/2-2].every(x=>'#='.includes(this.tile(tile(x),tile(feet+1)))))return actor(cx,feet);
    }
  }
}
