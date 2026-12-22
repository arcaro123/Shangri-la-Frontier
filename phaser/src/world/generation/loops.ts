import {TILE,type Climb,type Point,type RouteBranch} from '../region';
import {px,Room,type Segment} from './room';
import {WorldRandom} from './random';

type Profile={x:number;floor:number;roof:number};
type Plan={ends:[Profile,Profile];floor:Point[];tops:number[];chest:Point;side:number};
const {abs,min,max,round,sin,PI}=Math;
const names=[
  ['Galeria d’arrels','Cova del ressò'],['Galeria de les politges','Magatzem enfonsat'],['Cau de les canyes','Cambra de les aigües'],
  ['Pont de gebre','Galeria glaçada'],['Drusa oculta','Clarianes de cristall'],['Passadís de les llànties','Cambra de les cendres'],
  ['Galeria de la guàrdia','Armeria baixa'],['Cambra de les marees','El vell aqüeducte']
];

function mouths(r:Room,s:Segment){
  const out:Profile[]=[];
  for(let i=4;i<s.cols.length-4;i++){
    const [x,f]=[s.cols[i],s.floors[i]];
    if(!r.flat(x,f,2)||r.nearShaft(px(x),f*TILE,128)||r.theme(x)==='exterior')continue;
    if(r.marks.some(o=>o.kind!=='enemy'&&abs(o.x-px(x))<109&&abs(o.y-f*TILE)<112))continue;
    if(r.secrets.some(({bounds:[a,b,w,h]})=>x>=a-4&&x<a+w+4&&f>=b-3&&f<b+h+3))continue;
    let roof=f-1;
    while(roof>2&&r.tile(x,roof)!=='#')roof--;
    if(f-roof<4||f-roof>13)continue;
    out.push({x,floor:f,roof});
  }
  return out;
}

function reserve(r:Room,a:Profile,b:Profile,side:number,j:number):Plan|undefined{
  const roof=side<0;
  // There is always a longer wing and a short wing, but the ratio, side,
  // elevation and turn point depend on the seed. Both mouths rejoin the
  // same traversable approach, never skipping an arena door.
  const spur=(j&1)?-1:1,span=b.x-a.x,stretch=9+(j%8);
  const x0=a.x-(spur<0?stretch:3),x1=b.x+(spur>0?stretch:3);
  const compact=r.compact,graded=r.routeLayout==='graded'||compact;
  const shallow=(r.routeLayout==='lateral'||graded)&&side>0&&j>=64;
  const wave=shallow?1+j%2:3+j%3;
  const close=j>=64;
  const deltaA=roof?(compact?4+j%2:graded?5+j%3:9+j%4):shallow?(compact?7+j%2:8+j%2):close?10+j%3:12+j%4;
  const deltaB=roof?(compact?5+j%2:graded?7+j%3:13+j%4):shallow?(compact?8+j%2:9+j%2):close?11+j%3:14+(j>>2)%4;
  const ay=roof?a.roof-deltaA:a.floor+deltaA;
  const by=roof?b.roof-deltaB:b.floor+deltaB;
  const chestX=spur<0?x0+4:x1-4;
  const floor:Point[]=[],tops:number[]=[];
  for(let x=x0;x<=x1;x++){
    const t=max(0,min(1,(x-a.x)/span));
    let y=round(ay+(by-ay)*t+side*wave*sin(PI*t)**2);
    // Flatten the mouths and let the reward wing step away after the fork.
    if(abs(x-a.x)<=3)y=ay;
    if(abs(x-b.x)<=3)y=by;
    if(x<a.x-4||x>b.x+4)y+=side*min(3,Math.floor((x<a.x?a.x-x:b.x<x?x-b.x:0)/4));
    if(floor.length&&abs(y-floor.at(-1)![1])>1)return;
    const hall=abs(x-chestX)<=5?8:4+Number((x+j)%11<4);
    floor.push([x,y]);tops.push(y-hall);
  }
  const inShaft=(x:number)=>abs(x-a.x)<=2||abs(x-b.x)<=2;
  for(let i=0;i<floor.length;i++){
    const [x,y]=floor[i],top=tops[i];
    if(x<3||x>=r.w-3||top<3||y>=r.h-2)return;
    if(r.secrets.some(({bounds:[l,t,w,h]})=>x>=l-1&&x<=l+w&&top<=t+h&&y>=t))return;
    if(r.arenas.some(ar=>x>=ar.x0-2&&x<=ar.x1+2&&y>=ar.y/TILE-ar.roof-2&&top<=ar.y/TILE+2))return;
    // Keep an intact wall around the route. Shafts are the only places
    // where it is allowed to meet previously carved space.
    for(let ty=top-1;ty<=y+1;ty++)if(r.tile(x,ty)!=='#')return;
    if(!inShaft(x)&&[x0,x1].includes(x))for(let ty=top;ty<y;ty++)
      if(r.tile(x+(x===x0?-1:1),ty)!=='#')return;
  }
  for(const end of [a,b]){
    const target=floor[end.x-x0][1];
    if(abs(target-end.floor)<7)return;
    for(let x=end.x-2;x<=end.x+2;x++){
      if(roof){
        let met=false;
        for(let y=target;y<end.floor;y++){
          const tile=r.tile(x,y);
          if(tile==='.')met=true;
          else if(tile!=='#'||met)return;
        }
        if(!met)return;
      }else{
        const top=tops[end.x-x0];
        for(let y=end.floor;y<top;y++)if(r.tile(x,y)!=='#')return;
      }
    }
  }
  return {ends:[a,b],floor,tops,chest:[chestX,floor[chestX-x0][1]],side};
}

function build(r:Room,p:Plan,index:number){
  const {ends,floor,tops,chest}=p;
  const branchName=names[r.id][Number(p.side>0)];
  r.carve('branch',floor.map(([x])=>x),floor.map(([,y])=>y),tops,true);
  const shafts:Climb[]=[];
  for(const {x,floor:outer} of ends){
    const inner=floor[x-floor[0][0]][1];
    const [high,low]=[min(outer,inner),max(outer,inner)];
    for(let tx=x-2;tx<=x+2;tx++)r.dig(tx,high,low);
    const decks:Point[]=[];
    const compact=r.compact;
    for(let y=high,i=0;y<low;y+=r.flatArenas?4:r.routeLayout==='graded'||compact?2:3,i++){
      const wide=i===0||r.routeLayout==='lateral'||r.routeLayout==='graded'||compact;
      const left=wide?x-2:x-2+(i%2);
      r.platform(left,y,wide?5:4);
      decks.push([x,y]);
      if(i%3===1)r.torches.push([x+(i%2?-1:1),y-2]);
    }
    const shaft={x:px(x),high:high*TILE,low:low*TILE,decks};
    r.climbs.push(shaft);shafts.push(shaft);
  }
  for(let i=3;i<floor.length-3;i+=8){
    const [x,y]=floor[i];
    if(!ends.some(e=>abs(e.x-x)<4))r.torches.push([x,y-3]);
  }
  r.torches.push([chest[0]-2,chest[1]-3],[chest[0]+2,chest[1]-3]);
  r.reward(...chest,{kind:'cells',n:58+r.id*7+index*13});
  const route:RouteBranch={name:branchName,ends:ends.map(e=>[e.x,e.floor]) as [Point,Point],floor,tops,chest,shafts};
  r.branches.push(route);
}

/** Optional hand-shaped loops joined to actual terrain, not painted over
 * the map. A failed reservation never touches the original route. */
export function addLoops(r:Room){
  const rng=new WorldRandom(r.seed*4099+r.id*109+59);
  const tunnels=rng.shuffle(r.paths.filter(s=>s.kind==='tunnel'&&s.cols.length>=28));
  const order=[(r.seed+r.id)%2?-1:1,(r.seed+r.id)%2?1:-1];
  for(let pass=0;pass<2;pass++){
    for(const t of tunnels){
      const options=mouths(r,t);
      const choices=rng.shuffle(options.flatMap(a=>options.filter(b=>b.x-a.x>=(pass?12:15)&&b.x-a.x<=43).map(b=>[a,b] as const)));
      for(const [a,b] of choices){
        const offset=rng.int(0,63);
        const side=r.branches.length%2;
        const p=((r.routeLayout==='lateral'||r.routeLayout==='graded'||r.compact)&&side===0?reserve(r,a,b,1,offset+64):undefined)??reserve(r,a,b,order[side],offset)??reserve(r,a,b,order[1-side],offset)??reserve(r,a,b,1,offset+64)??
          (pass?reserve(r,a,b,-1,offset^3)??reserve(r,a,b,1,offset^3):undefined);
        if(!p)continue;
        build(r,p,r.branches.length);break;
      }
      if(r.branches.length===3)return;
    }
    if(r.branches.length>=2)return;
  }
}
