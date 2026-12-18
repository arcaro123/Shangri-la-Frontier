import {Room,px,range} from './room';
import {round} from './random';

const {sin,cos,PI,abs,min,max}=Math;
const limit=(v:number,mid:number,margin:number)=>max(mid-margin,min(mid+margin,v));
const pair=(a:string,b:string)=>a<b?a+' '+b:b+' '+a;

function corridor(r:Room,a:string,b:string,widths:Record<string,number>,optional:boolean){
  if(r.points[a][0]>r.points[b][0])[a,b]=[b,a];
  const [x0,f0]=r.points[a],[x1,f1]=r.points[b];
  if(x0===x1){
    const high=min(f0,f1),low=max(f0,f1);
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
    let f=round(f0+(f1-f0)*t+contour);
    if(length>18&&i>0&&i<length-1&&i%7<2)f=round((f+floors[i-1])/2);
    if(i)f=limit(f,floors[i-1],1);
    f=limit(f,f1,length-1-i);
    floors.push(f);tops.push(f-5-round((2+(n+k)%4)*shape));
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
  const floors=indices.map(i=>f+min(4,max(0,Math.floor((i-2)/2))));
  const tops=indices.map(i=>floors[i]-(i<9?3:4+round(4*sin((i-9)*PI/12))));
  r.carve('secret',cols,floors,tops);
  r.reward(cols[17],floors[17],{kind:'cells',n:r.rng.int(115,165)});
  const top=min(...tops);
  r.secrets.push({mouth:[cols[3],floors[3]],bounds:[min(cols[3],cols[20]),top,18,max(...floors)-top+1]});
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

export function layout(r:Room){
  const {chart:c,layout:rng,id:n,main,points}=r;
  const start=main[0],end=main.at(-1)!;
  const paths=[main,...c.branches.map(b=>b.split(' '))];
  const nodes=[...new Set(paths.flat())].sort();
  const links=(p:string[])=>p.slice(1).map((b,i)=>pair(p[i],b));
  const core=new Set(links(main)),edges=new Set(paths.flatMap(links));
  const mirror=rng.choice([-1,1]),maxCol=max(...nodes.map(k=>+k[0]));
  const mode=(r.seed+n*7)%3;
  const pitch=c.pitch+rng.int(-2,3)+[-3,2,5][mode],depth=c.depth+rng.int(-1,2)+[0,3,-1][mode];
  const [ax,height,decks]=c.arena,widths:Record<string,number>={};
  const bosses=new Map(c.bosses.map((boss,i)=>[main[main.length-c.bosses.length+i],boss]));
  const fixed=new Set([start,c.rest,c.fight,...bosses.keys()]);
  for(const k of nodes){
    const col=+k[0],row=+k[1];
    points[k]=[52+(mirror===1?col:maxCol-col)*pitch,34+row*depth+rng.int(-2,2)];
    widths[k]=bosses.has(k)?ax:k===c.fight?15:7+(row+col+n)%5;
    if(!fixed.has(k))widths[k]=max(7,widths[k]+[-1,1,2][(mode+row+col)%3]);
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
  const secret=options.sort((a,b)=>a.rank-b.rank)[0];
  fixed.add(secret.key);
  const spare:string[]=[];
  for(const a of nodes)for(const b of nodes){
    if(a>=b||fixed.has(a)||fixed.has(b)||a[1]!==b[1]||+b[0]- +a[0]!==1||edges.has(pair(a,b)))continue;
    spare.push(pair(a,b));
  }
  if(spare.length){
    const selected=rng.choice(spare);edges.add(selected);
    if(mode===2&&spare.length>1)edges.add(rng.choice(spare.filter(s=>s!==selected)));
  }
  r.w=max(...nodes.map(k=>points[k][0]))+58;
  r.h=max(...nodes.map(k=>points[k][1]))+19;
  r.rows=range(r.h).map(()=>Array<string>(r.w).fill('#'));
  const vertical=new Set<string>();
  for(const edge of [...edges].sort()){
    const [a,b]=edge.split(' ');
    r.edges.push([a,b]);
    if(points[a][0]===points[b][0]){vertical.add(a);vertical.add(b)}
    corridor(r,a,b,widths,!core.has(edge));
  }
  for(const k of nodes){
    const [x,f]=points[k],w=widths[k],boss=bosses.get(k),arena=!!boss||k===c.fight;
    const roof=boss?height:arena?12:7+(+k+n)%5;
    const cols=range(w*2+1,x-w),floors:number[]=[],tops:number[]=[];
    for(const col of cols){
      const offset=abs(col-x),t=(col-x)/w;
      const crown=[1-t*t,cos(t*PI/2)**2,1-abs(t)**3,1-abs(t),1-abs(t)*.8,1-t**4,1-Math.floor(abs(t)*3)/3,cos(t*PI/2)][n];
      let y=f;
      if(!fixed.has(k)&&!vertical.has(k)&&offset>3&&offset<w-2)
        y+=round(min(1.7,(w-5)/2)*sin((offset-3)*PI/max(1,w-5)))*((n+Number(k))%2?-1:1);
      floors.push(y);tops.push(y-5-round((roof-5)*crown));
    }
    const kind=boss?'boss':arena?'ambush':k===start||k===c.rest?'bench':'cavern';
    r.carve(kind,cols,floors,tops);
    if(kind==='boss'||kind==='ambush'){
      const left=x-w+2,right=x+w-2;
      for(const col of [left,right])for(let row=f-roof-1;row<f;row++)r.doors.add(row*r.w+col);
      r.arenas.push({kind,x0:x-w,x1:x+w+1,roof,x:px(x),y:32*f,left:(left+1)*32,right:right*32,...boss});
      for(const [offset,up,length] of boss?decks:[[-8,2,4],[4,3,5]])r.platform(x+offset,f-up,length);
      if(boss)r.marks.push({kind,x:px(x),y:f*32,left:32*(left+1),right:32*right,...boss});
    }else if(!fixed.has(k)&&!vertical.has(k)){
      const xx=x+[-3,0,3][(mode+Number(k))%3]-2;
      for(const up of mode===1?[3,6]:[3]){
        const y=f-up;
        if(range(5,xx).every(tx=>[y-2,y-1,y].every(ty=>r.tile(tx,ty)==='.')))r.platform(xx,y,5);
      }
    }
  }
  for(const lift of r.lifts)r.platform(Math.floor(lift.x/32)-2,lift.high/32,5);
  for(const k of [start,c.rest]){
    const [x,y]=points[k];r.marks.push({kind:'bench',x:px(x-6),y:32*y});
  }
  r.start=[px(points[start][0]),32*points[start][1]];
  passages(r,secret.key,secret.side,widths[secret.key]);
  pits(r);
  return nodes.filter(k=>!fixed.has(k));
}
