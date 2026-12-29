import {hazardPlan,trackHeight} from '../biome-hazards';
import type {Region} from '../region';
import type {Site,SceneKind} from '../sites';
import {px,type Room} from './room';
import {WorldRandom} from './random';

const danger:[SceneKind,string,number,number,number,number][]=[
 ['fumes','Fumarola d’arrel',.94,1.9,.86,10],
 ['vent','Vàlvula de pressió',1.02,1.35,1,16],
 ['spores','Clapa d’espores',.93,2.4,.74,12],
 ['frost','Llosa glaçada',.84,2.5,.65,13],
 ['shatter','Prisma esquerdat',1.12,1.7,.92,15],
 ['hex','Segell corrupte',1.14,1.8,.78,18],
 ['bolt','Espitllera armada',1.05,1.45,1,16],
 ['tide','Marea de la cripta',1.08,2.8,.64,15]
];
const blessing:[SceneKind,string][]=[
 ['restorative','Saba d’arrel'],['focus','Brasa de fornal'],['restorative','Arrel purificadora'],['restorative','Aigua de desglaç'],
 ['focus','Prisma afinat'],['focus','Benaurança del tron'],['supply','Provisió carmesina'],['supply','Ofrena de la cripta']
];

/** Append stable indexed encounters without changing legacy site claims, RNG or terrain.
 * Actual core corridors rather than world-X sampling: forked and backtracking maps
 * can put several traversable corridors in one column. No changes inside a fight. */
export function routeSites(r:Room,region:Region):Site[]{
 if(!r.biomeRooms.length)return [];
 const rng=new WorldRandom(r.seed*77813+r.id*2939+177);
 const incumbents=region.sites??[],sites:Site[]=[];
 const hazards=hazardPlan(region);
 const protectedAt=(x:number,y:number)=>{
  const close=(a:number,b:number,w:number,h:number)=>Math.abs(a-x)<w&&Math.abs(b-y)<h;
  if(close(...region.start,290,110)||close(...region.portal,245,110)||region.exitKey&&close(region.exitKey.x,region.exitKey.y,150,95))return true;
  if(r.nearShaft(x,y,94))return true;
  if(r.arenas.some(o=>x>(o.left??o.x)-135&&x<(o.right??o.x)+135&&y>=(o.ceiling??o.y-o.roof*32)-75&&y<=o.y+80))return true;
  if(region.secrets.some(s=>{
   const [l,t,w,h]=s.bounds;
   return (s.areas??[[l,t,w,h]]).some(([a,b,w,h])=>x>=a*32-90&&x<=(a+w)*32+90&&y>=b*32-50&&y<=(b+h)*32+65);
  }))return true;
  if(region.objects.some(o=>!['boss','ambush'].includes(o.kind)&&close(o.x,o.y,o.kind==='bench'?185:125,85)))return true;
  if([...(region.features??[]),...(region.events??[])].some(o=>close(o.x,o.y,115,90)))return true;
  if(incumbents.some(o=>close(o.x,o.y,180,110)))return true;
  if(region.objects.some(o=>o.reward?.pillars?.xs.some(xx=>close(xx,o.reward!.pillars!.y,132,90))))return true;
  return hazards.some(o=>o.track
   ?x>Math.min(o.track.start,o.track.end)-130&&x<Math.max(o.track.start,o.track.end)+130&&Math.abs(y-trackHeight(o.track,x))<100
   :close(o.x,o.y,135,105));
 };
 const paths=r.paths.filter(p=>p.kind==='tunnel'&&!p.optional);
 const candidates=(s:typeof paths[number])=>s.cols.flatMap((col,i)=>{
  const row=s.floors[i],x=px(col),y=row*32;
  if(i<3||i>s.cols.length-4||r.theme(col)==='exterior'||!r.flat(col,row,2)||protectedAt(x,y))return [];
  if(![-1,0,1].every(d=>r.tile(col+d,row-3)==='.'))return [];
  return [{x,y}];
 });
 const groups=rng.shuffle(paths.map(p=>rng.shuffle(candidates(p))).filter(p=>p.length>0));
 const xs=paths.flatMap(p=>p.cols.map(px));
 if(!xs.length)return [];
 const left=Math.min(...xs),right=Math.max(...xs),mid=(left+right)/2;
 const throughMiddle=(p:{x:number})=>Math.abs(p.x-mid)<(right-left)*.29;
 const byCenter=groups.map(g=>g.slice().sort((a,b)=>
   Math.floor(Math.abs(a.x-mid)/96)-Math.floor(Math.abs(b.x-mid)/96)));
 const add=(p:{x:number;y:number},benefit:boolean)=>{
  const [mechanic,name,warning,active,slow,reward]=danger[r.id];
  const [boon,title]=blessing[r.id];
  sites.push({...p,key:['core',r.id,p.x,p.y].join(':'),theme:r.chart.theme,delay:.12,
   mechanic:benefit?boon:mechanic,name:benefit?title:name,warning,active,open:benefit?8:4.5,
   color:r.chart.site.color,slow,reward:benefit?8:reward});
 };
 // Spread the risk over several actual passages before placing second sites.
 const eligible=(p:{x:number;y:number},gap:number)=>sites.every(o=>Math.abs(p.x-o.x)>=gap||Math.abs(p.y-o.y)>=140);
 // Keep rewards on the route but prefer its approaches. They should
 // not occupy all the good central openings intended for encounters.
 for(const g of [...byCenter].reverse()){
  if(sites.length>=2)break;
  const p=g.slice().reverse().find(p=>eligible(p,420));if(p)add(p,true);
 }
 const count=groups.length>=5?9:7;
 let threats=0;
 const round=(gap:number,where:(p:{x:number;y:number})=>boolean)=>{
  for(const g of byCenter){
   if(threats>=count)break;
   const p=g.find(p=>where(p)&&eligible(p,gap));
   if(p){add(p,false);threats++}
  }
 };
 // Fill multiple middle passages before spending slots around the margins.
 for(const gap of [470,375,290])round(gap,throughMiddle);
 for(const gap of [470,395,280,230,200])round(gap,()=>true);
 if(sites.filter(o=>!isRouteBoon(o)).length>=7)
  for(const g of [...groups].reverse()){
   const p=g.find(p=>eligible(p,295));if(p){add(p,true);break}
  }
 return sites;
}

export const isRouteBoon=(s:Site)=>s.mechanic==='restorative'||s.mechanic==='focus'||s.mechanic==='supply';
