import {TILE,type Landmark,type Point,type Region,type Spawn} from './region';
import type {AscentStage} from '../campaign/final-ascent';

type Span=[first:number,last:number,floor:number];
type Foe=[span:number,col:number,id:string,size:Spawn['size'],elite?:true];
type Prop=[name:string,col:number,y:number,side:'floor'|'ceiling'];
type Plan={name:string;theme:string;reverse?:true;spans:Span[];shelves:Span[];foes:Foe[];plates:[span:number,col:number][];props:Prop[]};

// Authored ledges, not reskins of generated biomes. The middle breach is mirrored.
const plans:readonly [Plan,Plan,Plan]=[
 {name:'I · Les Profunditats Esberlades',theme:'coves',
  spans:[[2,13,24],[16,25,23],[28,37,21],[40,50,21],[51,61,19],[64,73,17],[75,86,16]],
  shelves:[[19,23,19],[42,47,17],[65,69,13]],
  foes:[[1,23,'Spider','mitja'],[2,34,'Skeleton','mitja'],[3,45,'Flyer','mitja'],[4,58,'Slime','gran'],[5,70,'Spider','mitja',true]],
  plates:[[2,31],[4,54]],
  props:[['fern',6,24,'floor'],['moss',12,24,'floor'],['shroom',18,23,'floor'],['stalagmite',25,23,'floor'],['glowworms',33,21,'floor'],['stalagmite',49,21,'floor'],['fern',60,19,'floor'],['mushroom_s',66,17,'floor'],['moss',79,16,'floor']]},
 {name:'II · El Baluard Esfondrat',theme:'fortalesa',reverse:true,
  spans:[[2,14,24],[16,23,22],[26,33,22],[36,47,19],[50,61,18],[64,72,16],[75,86,14]],
  shelves:[[8,13,20],[27,31,18],[38,44,15],[54,59,14],[67,71,12]],
  foes:[[1,20,'Archer','mitja'],[2,29,'Knight','mitja'],[3,43,'Skeleton','mitja'],[4,57,'Knight','mitja',true],[5,68,'Archer','mitja',true]],
  plates:[[2,32],[3,39],[5,65]],
  props:[['barrel',6,24,'floor'],['grave',14,24,'floor'],['barrel',22,22,'floor'],['barrel',37,19,'floor'],['grave',47,19,'floor'],['barrel',51,18,'floor'],['grave',61,18,'floor'],['barrel',72,16,'floor'],['grave',79,14,'floor']]},
 {name:'III · L’Escala de la Llum',theme:'tron',
  spans:[[2,13,23],[16,24,21],[26,31,20],[35,43,20],[46,53,18],[56,64,16],[67,74,14],[76,86,13]],
  shelves:[[9,13,19],[26,30,16],[38,43,15],[55,60,12],[68,72,10]],
  foes:[[1,22,'Skeleton','mitja',true],[2,29,'Flyer','mitja'],[3,41,'Mage','mitja'],[4,50,'Knight','mitja'],[5,60,'Mage','mitja',true],[6,70,'Knight','gran']],
  plates:[[1,17],[3,36],[4,51],[6,73]],
  props:[['bones',6,23,'floor'],['rubble',12,23,'floor'],['lamp',23,21,'floor'],['bones_big',31,20,'floor'],['rubble',43,20,'floor'],['lamp',47,18,'floor'],['skull',53,18,'floor'],['rubble',57,16,'floor'],['lamp',64,16,'floor'],['bones',69,14,'floor']]}
];

export function finalAscentRegion(base:Region,stage:AscentStage):Region{
  const p=plans[stage],w=89,h=30;
  const world=(x:number)=>p.reverse?w-1-x:x;
  const xOf=(x:number)=>(world(x)+.5)*TILE;
  const rows=Array.from({length:h},(_,y)=>Array.from({length:w},(_,x):string=>
    y<2||y>=h-2||x<2||x>=w-2?'#':'.'));
  const line=(first:number,last:number,y:number,c:string)=>{
    for(let x=first;x<=last;x++)rows[y][world(x)]=c;
  };
  const decor:Region['decor']=[],torches:Point[]=[];
  const prop=(name:string,x:number,y:number,side:Prop[3])=>decor.push([name,xOf(x),y*TILE,side,p.theme]);
  const roofEnds=stage===2?[7,19,33,47,61]:[7,19,32,45,58,71,82];
  const roofProp=stage===0?'roots':stage===1?'banner':'chain';
  for(const [i,x] of roofEnds.entries()){
    const y=5+(i%3);
    for(let row=2;row<=y;row++){
      const half=(stage===0?3:2)+(row<y?2:0);
      line(x-half,x+half,row,'#');
    }
    prop(roofProp,x,y+1,'ceiling');
  }
  for(const [i,[first,last,floor]] of p.spans.entries()){
    // Broken masonry lips, deeper root masses and the fortress piers.
    for(let y=floor;y<=Math.min(h-2,floor+7);y++){
      const inset=y>floor+5?1:0;
      line(first+(i===0?0:inset),last-(i===p.spans.length-1?0:inset),y,'#');
    }
    const next=p.spans[i+1];
    if(next&&last+1<next[0]){
      const low=Math.min(h-3,floor+2);
      line(last+1,next[0]-1,low,'S');
      line(last+1,next[0]-1,low+1,'#');
    }
    if(i>0&&i!==p.spans.length-1)torches.push([world(first+2),floor-3]);
  }
  for(const [a,b,y] of p.shelves)line(a,b,y,'=');
  torches.push([world(6),p.spans[0][2]-3],[world(80),p.spans.at(-1)![2]-3]);
  for(const args of p.props)prop(...args);

  const firstFloor=p.spans[0][2],lastFloor=p.spans.at(-1)![2];
  const start:Point=[xOf(6),firstFloor*TILE],portal:Point=[xOf(81),lastFloor*TILE];
  const points:Record<string,Point>={start:[world(6),firstFloor]};
  const main=['start'];
  for(const [i,[a,b,y]] of p.spans.entries())if(i>0){
    const key='ledge-'+i;
    main.push(key);points[key]=[world(Math.floor((a+b)/2)),y];
  }
  main.push('portal');points.portal=[world(81),lastFloor];
  const objects:Landmark[]=[...p.plates.map(([i,x]):Landmark=>({kind:'trap',id:'spikes',x:xOf(x),y:p.spans[i][2]*TILE})),
    {kind:'portal',x:portal[0],y:portal[1]}];
  // A slit in the fortress wall faces the return route; the warning
  // uses the ordinary reusable, player-triggered dart rules.
  if(stage===1)objects.unshift({kind:'trap',id:'dart',x:xOf(44),y:p.spans[3][2]*TILE,dir:1});
  const enemies:Spawn[]=p.foes.map(([i,x,id,size,elite],key)=>({id,x:xOf(x),
    y:(p.spans[i][2]-(id==='Flyer'?3:0))*TILE,size,elite:!!elite,level:stage+4,key}));
  return {id:base.id,seed:base.seed,name:p.name,theme:p.theme,w,h,grid:rows.map(r=>r.join('')),
    ascent:stage,start,portal,next:[],lifts:[],secrets:[],main,points,edges:main.slice(1).map((id,i)=>[main[i],id]),
    objects,enemies,torches,decor,...(stage===2?{exterior:[75,87] as Point}:{})};
}
