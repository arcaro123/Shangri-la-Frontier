import {chamberRoof,ledgePattern,passageRoof,roomHeight,sideRelief} from './biome-shape';
import {hasBiomeShape,mapVariant} from '../region';
import {Room,px,range} from './room';
import {round} from './random';

const {sin,cos,PI,abs,min,max}=Math;
const limit=(v:number,mid:number,margin:number)=>max(mid-margin,min(mid+margin,v));
const pair=(a:string,b:string)=>a<b?a+' '+b:b+' '+a;

function corridor(r:Room,a:string,b:string,widths:Record<string,number>,optional:boolean,keepLift=false,arenaBay=0){
  if(r.points[a][0]>r.points[b][0])[a,b]=[b,a];
  const [x0,f0]=r.points[a],[x1,f1]=r.points[b];
  if(x0===x1){
    const high=min(f0,f1),low=max(f0,f1);
    if(r.routeLayout!=='classic'&&!keepLift){
      // A one-way shelf stair in a single open chamber. The room center
      // remains climbable with a full-height jump, even on the first biome.
      // Widen alternating pockets without cutting any nearby arena gates.
      const shaft=x0+arenaBay;
      if(arenaBay){
        // The combat room has a continuous stone floor; its staircase
        // belongs to an adjoining side bay, outside both arena gates.
        const side=Math.sign(arenaBay);
        const cols=range(abs(arenaBay)+6,x0,side);
        for(const floor of [high,low]){
          for(const col of cols)r.dig(col,floor-5,floor);
          for(const col of cols){
            if(abs(col-x0)<=abs(arenaBay)+2&&r.tile(col,floor)!=='#')r.rows[floor][col]='#';
          }
          // If the shaft bay meets an existing corridor at a different
          // height, rejoin it with small stone steps, never a four-tile lip.
          let stepFloor=floor;
          for(let offset=6;offset<=15;offset++){
            const col=shaft+offset*side;
            const connecting=r.paths.find(s=>{
              const i=col-s.cols[0];
              return i>=0&&i<s.cols.length&&abs(s.floors[i]-floor)<=7;
            });
            if(!connecting)break;
            const target=connecting.floors[col-connecting.cols[0]];
            stepFloor=limit(target,stepFloor,1);
            r.dig(col,stepFloor-5,stepFloor);
            r.rows[stepFloor][col]='#';
            if(stepFloor===target)break;
          }
        }
      }
      r.climbs.push({x:px(shaft),high:high*32,low:low*32,decks:[],...(arenaBay?{routeX:px(x0)}:{})});
      return;
    }
    for(let x=x0-2;x<=x0+2;x++)r.dig(x,high-2,low);
    r.platform(x0-2,high,5);
    r.lifts.push({x:px(x0),high:high*32,low:low*32,stops:[high*32,low*32]});
    return;
  }
  const left=x0+widths[a],length=x1-widths[b]-left+1;
  const cols=range(length,left),floors:number[]=[],tops:number[]=[];
  const {id:n,seed}=r,k=Number(a);
  for(let i=0;i<length;i++){
    const t=i/(length-1),shape=sin(PI*t)**2;
    let contour=(2.4+n%3*.7)*shape*((k+n)%2?1:-1);
    contour+=(1.4+n%2*.4)*sin(2*PI*t+n%3*.6)*shape;
    contour+=.9*sin(4*PI*t+k*.2)*shape*.55;
    contour+=(1.25+seed%7*.14)*sin(2*PI*t+(seed+k*17)%11*.4)*shape;
    if(r.routeLayout!=='classic')contour+=2.6*sin(3*PI*t+(n+k)%4)*shape;
    if(r.routeLayout==='graded'||r.compact)contour*=r.compact?.46:.60;
    if(r.routeLayout==='lateral')contour=.68*sin(2*PI*t+(n+k)%4)*shape;
    let f=round(f0+(f1-f0)*t+contour);
    if(length>18&&i>0&&i<length-1&&i%7<2)f=round((f+floors[i-1])/2);
    if(i)f=limit(f,floors[i-1],1);
    f=limit(f,f1,length-1-i);
    const arch=r.routeLayout!=='classic'?(r.compact?1.1:2.4)*sin(3*PI*t+(k+n)%3)**2*shape:0;
    const biome=hasBiomeShape(r.routeLayout)&&n!==6?passageRoof(n,t,(seed+k)%5*.21):0;
    floors.push(f);tops.push(f-5-Math.max(0,round((2+(n+k)%4)*shape+arch)+biome));
  }
  // Flat optional galleries support bridges. Regrade both approaches and
  // preserve the clearance and the one-tile step limit through the last lip.
  const old=floors.slice();
  if(optional&&length>=25&&abs(f0-f1)<=4){
    const center=Math.floor(length/2);
    floors.fill(old[center],center-6,center+7);
    for(let i=center-7;i>0;i--)floors[i]=limit(floors[i],floors[i+1],1);
    for(let i=center+7;i<length-1;i++)floors[i]=limit(floors[i],floors[i-1],1);
  }
  for(let i=1;i<length;i++){
    floors[i]=limit(limit(floors[i],floors[i-1],1),f1,length-1-i);
    tops[i]+=floors[i]-old[i];
  }
  r.carve('tunnel',cols,floors,tops,optional);
}

function pits(r:Room){
  const done:[number,number,number][]=[];
  for(const s of r.paths){
    if(!s.optional)continue;
    let made=0;
    for(let i=7;i<s.cols.length-8;i++){
      const left=s.cols[i],f=s.floors[i];
      if(r.flatArenas&&r.nearShaft(px(left),f*32))continue;
      if(!range(9,left-3).every(x=>r.tile(x,f-1)==='.'&&r.tile(x,f)==='#'&&r.tile(x,f+1)==='#'&&r.tile(x,f+2)==='#'))continue;
      if(done.some(([x,y,w])=>abs(left-x)<w+7&&abs(f-y)<4))continue;
      const width=(i+r.id)%2?3:4;
      for(let x=left;x<left+width;x++){
        r.rows[f+1][x]='.';r.rows[f+2][x]='S';
      }
      r.platform(left,f,width);done.push([left,f,width]);
      if(++made===2)break;
    }
    if(done.length>=2+Math.floor(r.id/3))break;
  }
}

function passages(r:Room,key:string,side:number,width:number){
  const [x,f]=r.points[key],indices=range(21);
  const cols=indices.map(i=>x+side*(width+i));
  // Keep the notch at the original height while putting the entire
  // engraved chamber, not just its reward annex, on one walkable floor.
  const floors=indices.map(i=>f+min(4,max(0,r.flatArenas?i-3:Math.floor((i-2)/2))));
  const tops=indices.map(i=>floors[i]-(i<9?3:4+round(4*sin((i-9)*PI/12))));
  r.carve('secret',cols,floors,tops);
  r.reward(cols[17],floors[17],{kind:'cells',n:r.rng.int(115,165)});
  const top=min(...tops);
  r.secrets.push({mouth:[cols[3],floors[3]],bounds:[min(cols[3],cols[20]),top,18,max(...floors)-top+1],
    ...(r.flatArenas?{areas:cols.slice(3).map((col,j)=>[col,tops[j+3],1,floors[j+3]-tops[j+3]] as [number,number,number,number])}:{})});
  r.points.secret=[cols[17],floors[17]];r.edges.push([key,'secret']);

  const end=r.main.at(-1)!,[ex,ef]=r.points[end];
  const adj=r.edges.filter(e=>e.includes(end)).map(([a,b])=>r.points[a===end?b:a][0]-ex);
  const score=(d:number)=>adj.filter(delta=>delta*d>0).length;
  const dir=score(1)<score(-1)||score(1)===score(-1)&&abs(ex-52)>abs(ex-(r.w-58))?1:-1;
  const exit=range(14,ex+dir*r.chart.arena[0],dir),outside=r.id===5;
  r.carve(outside?'exit':'portal',exit,exit.map(()=>ef),exit.map((_,i)=>ef-7-(outside?Math.floor(i/2):0)));
  r.portal=[px(exit[10]),ef*32];r.points.portal=[exit[10],ef];r.edges.push([end,'portal']);
  if(outside)r.exterior=[min(...exit),max(...exit)+1];
}

function carveClimbs(r:Room){
  for(const shaft of r.climbs){
    const x=Math.floor(shaft.x/32),high=shaft.high/32,low=shaft.low/32;
    const turn=(r.seed+r.id+x)%2?1:-1;
    if(r.compact){
      const bend=4*turn,offset=(y:number)=>round(bend*sin(PI*(y-high)/(low-high))**2);
      shaft.bend=bend;
      // The solid inside wall is a real dogleg in the terrain. A straight
      // fall cannot span the connector; at the return the banks open again.
      for(let y=high;y<low;y++){
        const dx=offset(y),half=y===high?4:3;
        r.rows[y].fill('.',x+dx-half,x+dx+half+1);
        // Where a tall lower chamber touches the elbow, keep a small
        // natural rock lip so holding down cannot skip the whole bend.
        if(abs(y-Math.floor((high+low)/2))<=1&&abs(dx)>half){
          r.rows[y][x]='#';
          r.rows[y][x-turn]='#';
        }
      }
      r.platform(x-4,high,9);
      shaft.decks.push([x,high]);
      const count=Math.ceil((low-high)/(r.flatArenas?4:2));
      for(let i=1;i<count;i++){
        const y=r.flatArenas?high+Math.round(i*(low-high)/count):high+i*2;
        const dx=offset(y),half=r.flatArenas?2:3;
        r.platform(x+dx-half,y,half*2+1);
        shaft.decks.push([x+dx,y]);
        if(i%(r.flatArenas?2:3)===1)r.torches.push([x+dx+2*turn,y-2]);
      }
      continue;
    }
    for(let y=high;y<low;y++){
      const n=Math.floor((y-high)/4),offset=turn*(n%2?1:-1);
      const width=3+Number((y-high)%8>=2&&(y-high)%8<=5);
      r.rows[y].fill('.',x-width+offset,x+width+offset+1);
    }
    // Bridge the upper mouth; hold down to descend. The uppermost
    // and bottom floors remain at the existing waypoints, not inside walls.
    r.platform(x-5,high,11);
    shaft.decks.push([x,high]);
    const step=r.routeLayout==='graded'?2:3;
    const gaps=Math.ceil((low-high)/step),short=gaps*step-(low-high);
    // Keep three-tile gaps at shared stops so a normal jump cannot skip a
    // landing and send the player into the adjoining shaft by accident.
    for(let y=high+step,index=0;y<low;y+=++index<=short?step-1:step){
      const offset=turn*(index%2?-1:1);
      r.platform(x-2+offset,y,r.routeLayout==='graded'?6:5);
      shaft.decks.push([x+offset,y]);
      if(index%3===1&&r.tile(x+offset*2,y-2)==='.')r.torches.push([x+offset*2,y-2]);
    }
  }
}

// An open split in the same cavern: keep the ground passage clear and
// offer a balcony with two short jumps (or a drop when heading back).
function balconies(r:Room){
  const paths=r.paths.filter(s=>s.kind==='tunnel'&&!s.optional);
  const preferred=(r.seed+r.id)%3;
  const order=range(paths.length).sort((a,b)=>Number(b%3===preferred)-Number(a%3===preferred));
  const taken:number[]=[];
  for(const index of order){
    if(taken.some(i=>abs(i-index)<2))continue;
    const s=paths[index];
    const windows=range(max(0,s.cols.length-20),0);
    for(const i of windows.sort((a,b)=>abs(a+10-s.cols.length/2)-abs(b+10-s.cols.length/2))){
      const cols=s.cols.slice(i,i+20),f=s.floors[i];
      if(!s.floors.slice(i,i+20).every(y=>y===f))continue;
      if(cols.some(x=>r.nearShaft(px(x),f*32,224)||r.arenas.some(a=>a.x0-2<=x&&x<=a.x1+2&&abs(a.y/32-f)<12)))continue;
      // Do not open a window into another tunnel or side chamber.
      if(cols.some((x,j)=>range(max(0,s.tops[i+j]-(f-12)),f-12).some(y=>r.tile(x,y)!=='#')))continue;
      for(const [j,x] of cols.entries()){
        const roof=f-(8+Number(j>=3&&j<=16)*2+Number(j>=7&&j<=12));
        r.dig(x,min(roof,s.tops[i+j]),f);
      }
      r.platform(cols[1],f-2,3);
      r.platform(cols[16],f-2,3);
      // A solid ledge rather than a marked shaft: both routes still run
      // along the same corridor, with enough room underneath for combat.
      for(const x of cols.slice(5,15))r.rows[f-4][x]='#';
      r.torches.push([cols[6],f-7],[cols[13],f-7]);
      r.reward(cols[10],f-4,{kind:'cells',n:32+5*r.id});
      taken.push(index);
      break;
    }
    if(taken.length===2)return;
  }
}

export function layout(r:Room){
  const {chart:c,layout:rng,id:n,main,points}=r;
  const start=main[0],end=main.at(-1)!;
  const lateral=r.routeLayout==='lateral',compact=r.compact,graded=r.routeLayout==='graded'||compact;
  // Spread the mandatory progression along one traversable band. The
  // ambush and secret keep their own side chambers, outside the main route.
  const landing='90'; // synthetic node used only in the lateral layout
  const detours=lateral?[[main[2],landing,c.fight],[main[main.length-4],c.secret]]:[];
  const paths=[main,...(lateral?detours:c.branches.map(b=>b.split(' ')))];
  const nodes=[...new Set(paths.flat())].sort();
  const links=(p:string[])=>p.slice(1).map((b,i)=>pair(p[i],b));
  const core=new Set(links(main)),edges=new Set(paths.flatMap(links));
  const mirror=rng.choice([-1,1]),maxCol=max(...nodes.map(k=>+k[0]));
  const mode=(r.seed+n*7)%3;
  // The marsh is packed more tightly than the other biomes. Reserve a
  // wider rock band there so new galleries have room without intersecting old rooms.
  const marsh=(r.routeLayout==='branched'||graded)&&n===2;
  const pitch=c.pitch+rng.int(-2,3)+[-3,2,5][mode]+(marsh?13:0);
  const oldDepth=c.depth+rng.int(-1,2)+[0,3,-1][mode]+(marsh?7:0);
  const depth=compact?max(c.arena[1]+3,15,round(oldDepth*.51)):graded?max(c.arena[1]+4,round(oldDepth*.66)):oldDepth;
  const [ax,height,decks]=c.arena,widths:Record<string,number>={};
  const bosses=new Map(c.bosses.map((boss,i)=>[main[main.length-c.bosses.length+i],boss]));
  const fixed=new Set([start,c.rest,c.fight,...bosses.keys(),...(lateral?[landing,c.secret]:[])]);
  const woven=r.routeLayout!=='classic';
  const elev=[0,5,-4,7,-5,2,-6].map((v,i)=>v*((r.seed+n+i)%3?1:-1));
  const displacement=[0,3,-4,4,-3,3,0];
  for(const k of nodes){
    const col=+k[0],row=+k[1];
    const wobble=rng.int(-2,2),ledge=woven?elev[col%elev.length]:0;
    points[k]=[52+(mirror===1?col:maxCol-col)*pitch+(woven?mirror*displacement[col%displacement.length]:0),
      34+row*depth+(graded?round(wobble*.5)+round(ledge*.5):wobble+ledge)];
    widths[k]=bosses.has(k)?ax:k===c.fight?15:7+(row+col+n)%5;
    if(!fixed.has(k))widths[k]=max(7,widths[k]+[-1,1,2][(mode+row+col)%3]);
  }
  if(lateral){
    const shift=[0,0,2,2,1,-1,-1,1,1,0];
    main.forEach((key,i)=>{
      const pos=mirror===1?i:main.length-1-i;
      const x=52+pos*(45+(n%3)+mode)+(pos-(main.length-1)/2<0?-1:1)*((pos+n)%3);
      points[key]=[x,43+shift[(i+n)%shift.length]];
    });
    const [ax,ay]=points[main[2]];
    points[landing]=[ax,ay-18-mode];
    widths[landing]=7;
    // Enter the arena through a side door, not a hole under the fighter.
    points[c.fight]=[ax+mirror*(widths[landing]+widths[c.fight]+8),points[landing][1]];
    const [sx,sy]=points[main[main.length-4]];
    points[c.secret]=[sx,sy+19+n%3];
  }
  // Use only free sides. Keep the preferred chamber, then preferred side,
  // then the original node order to break ties.
  const options:{key:string;side:number;rank:number}[]=[];
  for(const key of nodes)if(!fixed.has(key)){
    const [x,y]=points[key];
    for(const side of [-1,1]){
      if(nodes.some(k=>{
        const gap=(points[k][0]-x)*side;
        return gap>0&&(edges.has(pair(k,key))||gap<widths[key]+30+widths[k]&&abs(points[k][1]-y)<16);
      }))continue;
      options.push({key,side,rank:2*Number(key!==c.secret)+Number(side!==c.secret_dir*mirror)});
    }
  }
  const secret=lateral?{key:c.secret,side:mirror}:options.sort((a,b)=>a.rank-b.rank)[0];
  fixed.add(secret.key);
  const spare:string[]=[];
  for(const a of nodes)for(const b of nodes){
    if(a>=b||fixed.has(a)||fixed.has(b)||a[1]!==b[1]||+b[0]- +a[0]!==1||edges.has(pair(a,b)))continue;
    spare.push(pair(a,b));
  }
  if(!lateral&&spare.length){
    const selected=rng.choice(spare);edges.add(selected);
    if(mode===2&&spare.length>1)edges.add(rng.choice(spare.filter(s=>s!==selected)));
  }
  r.w=max(...nodes.map(k=>points[k][0]))+58;
  r.h=max(...nodes.map(k=>points[k][1]))+19;
  r.rows=range(r.h).map(()=>Array<string>(r.w).fill('#'));
  const vertical=new Set<string>();
  const liftEdges=[...core].filter(e=>{const [a,b]=e.split(' ');return a[0]===b[0]&&!bosses.has(a)&&!bosses.has(b)});
  const heritageLift=woven&&!lateral&&!graded&&(n===1||n===6)&&liftEdges.length?liftEdges[(r.seed+n)%liftEdges.length]:undefined;
  const flat=new Set([...bosses.keys(),c.fight]);
  const sorted=[...edges].sort();
  // Carve ordinary corridors first. A side bay can then join a
  // neighboring passage without leaving a slit across an arena floor.
  const ordered=r.flatArenas?[...sorted.filter(e=>e[0]!==e[3]),...sorted.filter(e=>e[0]===e[3])]:sorted;
  for(const edge of ordered){
    const [a,b]=edge.split(' ');
    if(points[a][0]===points[b][0]){vertical.add(a);vertical.add(b)}
    let bay=0;
    if(r.flatArenas&&points[a][0]===points[b][0]&&(flat.has(a)||flat.has(b))){
      const x=points[a][0];
      const score=(side:number)=>nodes.filter(k=>Math.sign(points[k][0]-x)===side&&
        (edges.has(pair(a,k))||edges.has(pair(b,k)))).length;
      const side=score(-1)===score(1)?mirror:score(-1)<score(1)?-1:1;
      bay=side*(max(widths[a],widths[b])+7);
    }
    corridor(r,a,b,widths,!core.has(edge),edge===heritageLift,bay);
  }
  r.edges.push(...sorted.map(e=>e.split(' ') as [string,string]));
  for(const k of nodes){
    const [x,f]=points[k],w=widths[k],boss=bosses.get(k),arena=!!boss||k===c.fight;
    const themed=hasBiomeShape(r.routeLayout)&&!arena;
    const roof=boss?height:arena?12:7+(+k+n)%5+(themed?roomHeight(n):0);
    const cols=range(w*2+1,x-w),floors:number[]=[],tops:number[]=[];
    for(const col of cols){
      const offset=abs(col-x),t=(col-x)/w;
      const crown=[1-t*t,cos(t*PI/2)**2,1-abs(t)**3,1-abs(t),1-abs(t)*.8,1-t**4,1-Math.floor(abs(t)*3)/3,cos(t*PI/2)][n];
      let y=f;
      if(!lateral&&!fixed.has(k)&&!vertical.has(k)&&offset>3&&offset<w-2)
        y+=round(min(1.7,(w-5)/2)*sin((offset-3)*PI/max(1,w-5)))*((n+Number(k))%2?-1:1);
      if(themed&&!fixed.has(k)&&!vertical.has(k)&&offset>3&&offset<w-2)y=f+sideRelief(n,t,(n+Number(k))*.7);
      floors.push(y);tops.push(y-5-round((roof-5)*(themed?chamberRoof(n,t,Number(k),mapVariant(r.routeLayout)):crown)));
    }
    const kind=boss?'boss':arena?'ambush':k===start||k===c.rest?'bench':'cavern';
    r.carve(kind,cols,floors,tops);
    if(themed&&(k===start||!fixed.has(k)))r.biomeRooms.push({x,y:f,half:w,top:Math.min(...tops),index:Number(k)});
    if(kind==='boss'||kind==='ambush'){
      const left=x-w+2,right=x+w-2;
      for(const col of [left,right])for(let row=f-roof-1;row<f;row++)r.doors.add(row*r.w+col);
      const box={kind,x:px(x),y:32*f,left:(left+1)*32,right:right*32,
        ...(r.flatArenas?{ceiling:(f-roof)*32}:{}),...boss} as const;
      r.arenas.push({...box,x0:x-w,x1:x+w+1,roof});
      if(!r.flatArenas)for(const [offset,up,length] of boss?decks:[[-8,2,4],[4,3,5]])r.platform(x+offset,f-up,length);
      if(boss)r.marks.push(box);
    }else if(!fixed.has(k)&&!vertical.has(k)){
      const xx=x+[-3,0,3][(mode+Number(k))%3]-2;
      const ledge=ledgePattern[n],where=x-Math.floor(ledge.width/2)+ledge.offset*(mapVariant(r.routeLayout)===1?1:-1);
      const wellFits=(tx:number,y:number,width:number)=>range(width,tx).every(col=>[y-2,y-1,y].every(ty=>r.tile(col,ty)==='.'));
      if(themed&&n!==6&&wellFits(where,f-ledge.height,ledge.width))r.platform(where,f-ledge.height,ledge.width);
      else for(const up of r.flatArenas?[4]:mode===1?[3,6]:[3]){
        const y=f-up;
        if(wellFits(xx,y,5))r.platform(xx,y,5);
      }
    }
  }
  if(woven&&!r.flatArenas)carveClimbs(r);
  for(const lift of r.lifts)r.platform(Math.floor(lift.x/32)-2,lift.high/32,5);
  for(const k of [start,c.rest]){
    const [x,y]=points[k];r.marks.push({kind:'bench',x:px(x-6),y:32*y});
  }
  r.start=[px(points[start][0]),32*points[start][1]];
  passages(r,secret.key,secret.side,widths[secret.key]);
  if(r.flatArenas){
    carveClimbs(r);
    for(const a of r.arenas){
      const f=a.y/32,l=a.left!/32,right=a.right!/32;
      // Preserve the arena's stone slab even if independent routes overlap
      // its footprint on another level. No holes or drop-through platforms.
      r.rows[f].fill('#',l,right);
    }
  }
  pits(r);
  if(lateral)balconies(r);
  return nodes.filter(k=>!fixed.has(k));
}
