import type {Exceptional} from '../../core/types';
import type {Feature,Point,Ruin,Spawn} from '../region';
import {Room,px,tile} from './room';
import {WorldRandom} from './random';

const {abs}=Math;
const hidden=(r:Room,x:number,y:number)=>r.secrets.some(({bounds:[a,b,w,h]})=>x>=a&&x<a+w&&y>=b&&y<b+h);

function available(r:Room){
  const blocked:Point[]=[r.start,r.portal,...r.marks.map<Point>(m=>[m.x,m.y])];
  for(const l of r.lifts)blocked.push([l.x,l.high],[l.x,l.low]);
  const points:Point[]=[];
  for(const [col,ty] of r.spots(4,r.w-4,3,r.h-2)){
    const row=ty+1,x=px(col),y=row*32;
    if(!r.flat(col,row,2)||blocked.some(([a,b])=>abs(a-x)<160&&abs(b-y)<100))continue;
    if(r.arenas.some(a=>a.x0-2<=col&&col<=a.x1+2&&abs(y-a.y)<280))continue;
    if([-2,-1,0,1,2].some(d=>hidden(r,col+d,ty)||r.tile(col+d,row-3)!=='.'))continue;
    points.push([x,y]);
  }
  return points;
}

export type Placement={features:Feature[];storySpots:Point[];candidates:Point[]};

/** The original placement pass sees the map before optional galleries.
 * Keep the first two story slots free for the expedition's NPC scheduler. */
export function placeFeatures(r:Room):Placement{
  const rng=new WorldRandom(r.seed*193+r.id*997+615);
  const candidates=available(r),spots=rng.shuffle(candidates.slice());
  const used:Point[]=[],features:Feature[]=[],storySpots:Point[]=[];
  const place=()=>{
    const pos=spots.find(([x,y])=>used.every(([a,b])=>abs(x-a)>200||abs(y-b)>110));
    if(pos)used.push(pos);
    return pos;
  };
  const counts:Record<string,number>={monolith:3,vein:3,fungus:7,cart:2};
  r.chart.features.forEach(([kind,name,prop,effect,chance],i)=>{
    if(rng.random()>=chance&&i>=2)return;
    const count=counts[kind]??1,before=features.length;
    for(let j=0;j<count;j++){
      const point=place();
      if(!point)break;
      features.push({key:kind+':'+j,kind,name,prop,effect,x:point[0],y:point[1]});
    }
    if((kind==='monolith'||kind==='cart')&&features.length-before<count){
      used.length=before;features.length=before;
    }
  });
  const [count]=rng.weighted([[0,35],[1,35],[2,20],[3,10]] as [number,number][]);
  for(let i=0;i<Math.min(2,count);i++){
    const point=place();
    if(point)storySpots.push(point);
  }
  return {features,storySpots,candidates};
}

function landmark(r:Room,plan:Placement,ruin:Ruin){
  const others=plan.features,spawns:Point[]=[r.start,r.portal,...r.marks.map<Point>(m=>[m.x,m.y])];
  const options=plan.candidates.filter(([x,y])=>{
    const col=tile(x),row=tile(y);
    if(col<5||col>=r.w-5||row<6||row>=r.h)return false;
    if(spawns.some(([a,b])=>abs(a-x)<=200&&abs(b-y)<=190))return false;
    if(others.some(f=>abs(f.x-x)<=300&&abs(f.y-y)<=190))return false;
    if(plan.storySpots.some(([a,b])=>abs(a-x)<=300&&abs(b-y)<=190))return false;
    if(r.arenas.some(a=>a.x0-4<=col&&col<=a.x1+4&&abs(y-a.y)<320))return false;
    if(!r.flat(col,row,4))return false;
    for(let i=col-4;i<=col+4;i++)for(let j=row-5;j<row;j++)if(r.tile(i,j)!=='.'||hidden(r,i,j))return false;
    return true;
  });
  if(!options.length)return;
  const [x,y]=new WorldRandom(r.seed*8191+r.id*31+52).choice(options);
  others.push({key:'m4:'+ruin.kind,kind:ruin.kind,name:ruin.name,prop:'grave',effect:'event',x,y,ruin});
}

function rareEnemy(r:Room,plan:Placement,enemies:Spawn[]){
  if(!new WorldRandom(r.seed*977+12303).sample([1,2,3,4,5,6],2).includes(r.id))return;
  const families:Record<string,Exceptional>={archer:'archer',darkelf:'archer',knight:'knight',mage:'mage'};
  const groups=new Map<Exceptional,number[]>();
  r.marks.forEach((m,index)=>{
    if(m.kind!=='enemy'||m.monster.elite)return;
    const {x,y}=m,kind=families[m.monster.tag];
    if(!kind||abs(x-r.start[0])<350&&abs(y-r.start[1])<200)return;
    if(r.arenas.some(a=>a.left!-96<=x&&x<=a.right!+96&&abs(y-a.y)<320))return;
    if(r.marks.some(a=>a.kind==='bench'&&abs(x-a.x)<130&&abs(y-a.y)<100))return;
    if(plan.features.some(a=>abs(a.x-x)<160&&abs(a.y-y)<120))return;
    if(plan.storySpots.some(([a,b])=>abs(a-x)<160&&abs(b-y)<120))return;
    if(!groups.has(kind))groups.set(kind,[]);
    groups.get(kind)!.push(index);
  });
  if(!groups.size)return;
  const rng=new WorldRandom(r.seed*65537+r.id*7+193);
  const kind=rng.choice([...groups.keys()].sort()),key=rng.choice(groups.get(kind)!);
  const actor=enemies.find(e=>e.key===key);
  if(actor)actor.variant=kind;
}

export function finishFeatures(r:Room,plan:Placement,enemies:Spawn[]){
  const rng=new WorldRandom(r.seed*8261+401);
  if(rng.random()<.36){
    const ruin=rng.choice(r.rules.ruins);
    if(rng.choice(ruin.biomes)===r.id)landmark(r,plan,ruin);
  }
  if(r.gallery){
    const {lo,hi,floor}=r.gallery;
    plan.features.push({kind:'vortex_attunement',key:'vortex_attunement:'+r.seed+':'+r.id,
      x:px(Math.floor((lo+hi)/2)),y:floor*32,name:'Altar de ressonància',effect:'event',prop:'grave',choices:r.rules.disciplines[r.id]});
  }
  rareEnemy(r,plan,enemies);
}
