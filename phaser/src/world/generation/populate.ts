import {cabins} from '../transit';
import type {Landmark,Point} from '../region';
import {Room,important,px,range,tile,type Monster,type Reward} from './room';
const {abs,min,max,floor}=Math;

// Placement retries are part of the seeded sequence, including rejected
// large bodies, occupied platforms and insufficient flight clearance.
function group(r:Room,spots:Point[],count:number,wave?:Landmark){
  const {rng,chart}=r,taken:number[]=[];
  const weights:[string,number][]=wave?[['normal',50],['gran',14],['volador',16],['dist',20]]:r.rules.weights;
  if(!spots.length)return;
  for(let tries=0;tries<(wave?200:count*25)&&taken.length<count;tries++){
    const [cat]=rng.weighted(weights);
    const [tag,size]=rng.weighted(chart.pool[cat]);
    const [x,y]=rng.choice(spots);
    if(taken.some(other=>abs(x-other)<3))continue;
    if(cat==='gran'||size==='gran'){
      if(!range(5,x-2).every(tx=>r.tile(tx,y+1)==='#'&&r.tile(tx,y)==='.'))continue;
      if(!range(4,1).every(d=>r.tile(x,y-d)==='.'))continue;
    }else if(!wave&&['knight','skeleton','orc','lizard'].includes(tag)&&
        ![x-1,x+1].every(tx=>'#='.includes(r.tile(tx,y+1))))continue;
    const up=cat==='volador'?rng.int(3,5):0;
    if(up&&!range(up+2).every(d=>r.tile(x,y-d)==='.'))continue;
    const elite=!wave&&(cat==='normal'||cat==='gran')&&rng.random()<.05+.04*r.id;
    const monster:Monster={tag,size,elite,level:wave?chart.tier:r.id};
    const cx=px(x),feet=(y+1-up)*32;
    if(wave){
      const actor=r.fit(monster,cx,feet);
      if(actor)wave.wave!.push(actor);
    }else r.marks.push({kind:'enemy',x:cx,y:feet,monster});
    taken.push(x);
  }
}

function traps(r:Room,nodes:string[]){
  nodes.forEach((key,i)=>{
    const [x,f]=r.points[key];
    let placed=0;
    for(const offset of [5,-5,4,-4,7,-7]){
      const tx=x+offset,cx=px(tx),y=f*32;
      if(r.marks.some(m=>important(m)&&abs(cx-m.x)<160&&abs(y-m.y)<96)||r.nearShaft(cx,y))continue;
      if(![tx-1,tx,tx+1].every(col=>r.tile(col,f)==='#'&&r.tile(col,f-1)==='.'))continue;
      // Leave empty ordinal slots where vents used to be, so older save
      // indexes, spawn randomness and placements have the same meaning.
      const id=['dart','retired','spikes'][(i+placed+r.id)%3];
      r.marks.push({kind:'trap',x:cx,y,id,dir:offset>0?-1:1,phase:r.rng.random()*3});
      if(++placed>=2-(i+r.id)%2)break;
    }
  });
}

function decorations(r:Room){
  const {rng,chart:{theme}}=r;
  const props=r.rules.decor[theme].flatMap(([name,where,w])=>range(w).map(()=>[name,where]));
  for(const s of r.segments){
    const spots=r.segmentSpots(s,2,1);
    for(let i=0;i<max(4,floor(s.cols.length/2));i++){
      const [name,where]=rng.choice(props);
      if(where==='floor'&&spots.length){
        const [tx,ty]=rng.choice(spots);
        r.decor.push([name,tx*32+rng.int(2,28),(ty+1)*32,where,theme]);
      }else if(where==='ceiling'&&s.kind!=='exit'){
        const j=rng.int(0,s.cols.length-1),x=s.cols[j],y=s.tops[j];
        if(r.tile(x,y)==='.'&&r.tile(x,y-1)==='#')r.decor.push([name,x*32+rng.int(0,16),y*32,where,theme]);
      }
    }
    for(let i=4;i<s.cols.length-3;i+=11){
      const x=s.cols[i],y=s.tops[i]+3;
      if(r.tile(x,y)==='.'&&r.tile(x,y+1)==='.')r.torches.push([x,y]);
    }
  }
}

function waves(r:Room){
  for(const a of r.arenas){
    if(a.kind!=='ambush')continue;
    const f=a.y/32;
    a.wave=[];
    group(r,r.spots(a.x0+8,a.x1-8,f-14,f+1),5+r.chart.tier,a);
    const kind=r.rng.choice(['weapon','weapon','skill','cells']);
    a.reward=kind==='cells'?{kind,n:r.rng.int(120,200)}:
      {kind,id:r.rng.choice(kind==='weapon'?r.rules.weapons:r.rules.skills)};
    a.name=a.reward.id?r.rules.names[a.reward.id]:a.reward.n+' brases';
  }
}

function treasures(r:Room){
  const {rng,rules}=r;
  const areas=rng.shuffle(r.paths.slice());
  const weapons=rng.sample(rules.weapons,4),skills=rng.sample(rules.skills,1);
  let weapon=0;
  for(let i=0;i<8;i++){
    const spots=r.segmentSpots(areas[i],5).sort((a,b)=>a[1]-b[1]);
    if(!spots.length)continue;
    const [tx,y]=rng.choice(spots.slice(0,max(2,floor(spots.length/4))));
    if(i===7)r.marks.push({kind:'heart',x:px(tx),y:(y+1)*32});
    else if(i<4)r.reward(tx,y+1,{kind:'weapon',id:weapons[weapon++]});
    else if(i===4)r.reward(tx,y+1,{kind:'skill',id:skills[0]});
    else r.reward(tx,y+1,{kind:'cells',n:rng.int(90,160)});
  }
  let placed=0;
  for(const s of r.layout.shuffle(r.paths.filter(seg=>seg.optional))){
    const mid=s.cols.length/2;
    for(const i of range(s.cols.length-10,5).sort((a,b)=>abs(a-mid)-abs(b-mid))){
      const tx=s.cols[i],f=s.floors[i],x=px(tx),y=f*32;
      if(!r.flat(tx,f,1)||r.nearShaft(x,y)||r.marks.some(o=>abs(o.x-x)<150&&abs(o.y-y)<100))continue;
      r.reward(tx,f,{kind:'cells',n:r.layout.int(70,115)});
      placed++;break;
    }
    if(placed>=2)break;
  }
}

function curse(r:Room){
  const choices:[Reward,Point][]=[];
  const inArena=(x:number,y:number)=>r.arenas.some(a=>a.x0<=x&&x<=a.x1&&abs(y-a.y)<150);
  for(const m of r.marks){
    if(m.kind!=='chest'||m.reward?.kind!=='cells'||inArena(m.x/32,m.y))continue;
    const tx=tile(m.x),fy=tile(m.y);
    for(const delta of [4,-4,5,-5,3,-3,6,-6]){
      const col=tx+delta,x=px(col);
      if(col<2||col>=r.w-2||r.tile(col,fy)!=='#'||inArena(col,m.y))continue;
      if(!range(abs(delta)+1,min(col,tx)).every(i=>r.tile(i,fy-1)==='.'))continue;
      if(r.marks.some(o=>important(o)&&abs(o.x-x)<80&&abs(o.y-m.y)<80))continue;
      choices.push([m.reward,[x,m.y]]);break;
    }
  }
  if(!choices.length)return;
  const [reward,guard]=choices[(r.seed+r.id)%choices.length];
  reward.curse=true;reward.guard=guard;
}

function relocate(r:Room){
  const occupied=r.marks.map(m=>[m.x,m.y]);
  const result=r.marks.filter((m,i)=>{
    if((m.kind!=='chest'&&m.kind!=='heart')||!r.nearShaft(m.x,m.y,96))return true;
    const tx=tile(m.x),fy=tile(m.y);
    for(const radius of [12,24,48]){
      let cost=Infinity;
      for(let col=max(2,tx-radius);col<=min(r.w-3,tx+radius);col++){
        for(let row=max(3,fy-6);row<=min(r.h-2,fy+6);row++){
          const x=px(col),y=row*32,d=abs(col-tx)+2*abs(row-fy);
          if(d>=cost||r.nearShaft(x,y,96)||!r.flat(col,row,1))continue;
          if(occupied.some(([a,b],j)=>j!==i&&abs(x-a)<96&&abs(y-b)<70))continue;
          cost=d;m.x=x;m.y=y;
        }
      }
      if(cost!==Infinity){occupied[i]=[m.x,m.y];return true}
    }
    return false;
  });
  r.marks.splice(0,r.marks.length,...result);
}

export function populate(r:Room,trapNodes:string[]){
  for(const s of r.paths)group(r,r.segmentSpots(s,5),max(1,floor(s.cols.length/13)));
  traps(r,trapNodes);
  decorations(r);
  waves(r);
  r.lifts=cabins(r.lifts).map(({x,high,low,stops})=>({x,high,low,stops}));
  treasures(r);
  curse(r);
  relocate(r);
}
