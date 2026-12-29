import {Room,important,px,range,tile,type Segment} from './room';
import {WorldRandom} from './random';
import type {Point,Region} from '../region';

const {min,max,abs,floor}=Math;
export function supported(r:Room,[name,x,y,side]:Region['decor'][number]){
  const size=r.rules.dimensions[name];
  if(!size)return false;
  const [w,h]=size,ground=side==='floor',left=ground?x-floor(w/2):x;
  const first=tile(ground?y-h:y),last=ground?tile(y):tile(y+h-1)+1;
  for(let col=tile(left);col<=tile(left+w-1);col++){
    if(r.tile(col,tile(y)-(ground?0:1))!=='#')return false;
    for(let row=first;row<last;row++)if(r.tile(col,row)!=='.')return false;
  }
  return true;
}

/** Check supporting rock before digging upper galleries. Decorations
 * dislodged by a new shaft are checked again after the cut. */
export function anchor(r:Room){
  const occupied=new Set<string>();
  const protect=r.marks.filter(m=>m.kind!=='enemy').map(o=>[tile(o.x),tile(o.y)]);
  protect.push(r.portal.map(tile));
  r.decor=r.decor.filter(prop=>{
    const [,x,y,where]=prop,col=tile(x),row=tile(y),key=[col,row,where].join('/');
    if(where==='floor'&&protect.some(([a,b])=>abs(a-col)<=2&&abs(b-row)<=2))return false;
    if(occupied.has(key)||!supported(r,prop))return false;
    occupied.add(key);return true;
  });
  const torches=r.torches.filter(([x,y])=>{
    const key=x+'/'+y;
    if(occupied.has(key)||r.tile(x,y)!=='.'||r.tile(x,y+1)!=='.')return false;
    occupied.add(key);
    for(let i=1;i<=6;i++){
      const c=r.tile(x,y-i);
      if(c!=='.')return c==='#';
    }
    return false;
  });
  r.torches.splice(0,r.torches.length,...torches);
}

export function vault(r:Room){
  const {cols,floors}=r.segments.find(s=>s.kind==='secret')!;
  const end=cols[20],fy=floors[20],dir=Math.sign(end-cols[0]),roof=fy-5;
  const {mystery:m}=r;
  const plan=r.flatArenas?[7,10,13,16,19]:[5,8,11,14,19];
  if(plan.every(i=>r.tile(cols[i],floors[i])==='#'&&[1,2,3].every(h=>r.tile(cols[i],floors[i]-h)==='.'))){
    plan.forEach((i,j)=>{
      const id=j===0?'clue':j===4?'return':'stone'+(j-1);
      const name=j===0?m.title:j===4?'Entrada secreta':m.symbols[j-1];
      r.lore.push({kind:'lore',id,name,x:px(cols[i]),y:floors[i]*32});
    });
  }
  for(const length of [9,8,7]){
    const extra=range(length,end+dir,dir),tail=end+(length+1)*dir;
    if(roof<2||fy+2>=r.h||![...extra,tail].every(x=>x>=2&&x<r.w-2&&range(8,roof-1).every(y=>r.tile(x,y)==='#')))continue;
    if(!range(3,fy-3).some(y=>r.tile(end,y)==='.'))continue;
    for(const x of extra)r.dig(x,roof,fy);
    const [left,top,w,h]=r.secrets[0].bounds,lo=min(left,...extra),y0=min(top,roof);
    r.secrets[0].bounds=[lo,y0,max(left+w,max(...extra)+1)-lo,max(top+h,fy)-y0];
    r.secrets[0].areas?.push([min(...extra),roof,length,fy-roof]);
    r.torches.push([extra[length-3],roof+1]);
    m.spawn=[px(extra[length-2]),fy*32];
    r.lore.push({kind:'lore',id:'vault',name:'Cambra interior',x:px(extra[1]),y:fy*32});
    break;
  }
}

function candidate(r:Room,s:Segment,i:number){
  const lo=s.cols[i],hi=lo+23,fs=s.floors.slice(i,i+24),cs=s.tops.slice(i,i+24);
  if(max(...fs)-min(...fs)>2)return;
  const floor=min(...cs)-2,roof=floor-6;
  if(roof<2||lo<2||hi>=r.w-2)return;
  for(let x=lo-1;x<=hi+1;x++)for(let y=roof-1;y<=floor;y++)if(r.tile(x,y)!=='#')return;
  const centers=[lo+3,hi-3];
  for(const col of centers){
    for(let x=col-2;x<=col+2;x++){
      const j=x-lo;
      if(fs[j]-floor>17||r.tile(x,fs[j])!=='#')return;
      for(let y=floor;y<fs[j];y++)if(r.tile(x,y)!==(y<cs[j]?'#':'.'))return;
    }
    if(r.lifts.some(l=>abs(l.x/32-col)<5&&l.high/32<=max(...fs)&&l.low/32>=roof))return;
    if(r.marks.some(m=>important(m)&&abs(m.x/32-col-.5)<4&&m.y/32>=roof-1&&m.y/32<=max(...fs)+1))return;
  }
  return {lo,hi,fs,cs,floor,roof,centers};
}

function annex(r:Room){
  if(!r.gallery||(r.seed*31+r.id*7)%5)return;
  const {lo,hi,floor}=r.gallery,roof=floor-6;
  for(const dir of r.seed%2?[1,-1]:[-1,1]){
    const edge=dir>0?hi:lo,cols=range(10,edge+dir,dir);
    if(![...cols,edge+dir*11].every(x=>x>=2&&x<r.w-2&&range(8,roof-1).every(y=>r.tile(x,y)==='#')))continue;
    if(!range(4,floor-4).every(y=>r.tile(edge,y)==='.'))continue;
    for(const x of cols)r.dig(x,roof,floor);
    const tag=['spider','golem','slime','skeleton','knight','knight','knight','skeleton'][r.id];
    const guard=r.marks.length;
    r.marks.push({kind:'enemy',x:px(cols[3]),y:floor*32,monster:{tag,size:'mitja',elite:true,level:Math.floor(r.id/2)}});
    r.reward(cols[7],floor,{kind:'cells',n:160+40*r.id,vortex_annex:true,vault_guard:guard});
    r.torches.push([cols[5],roof+2]);
    r.gallery.annex=(min(...cols)+max(...cols)+1)*16;
    break;
  }
}

export function galleries(r:Room){
  const candidates=[];
  for(const seg of r.paths){
    if(seg.kind!=='tunnel')continue;
    for(let i=4;i<seg.cols.length-27;i+=3){
      const section=candidate(r,seg,i);
      if(section)candidates.push(section);
    }
  }
  if(!candidates.length)return;
  const rng=new WorldRandom(r.seed*7237+r.id*191+826);
  const {lo,hi,roof,floor,centers,fs,cs}=rng.choice(candidates);
  for(let x=lo;x<=hi;x++)r.dig(x,roof,floor);
  const landings:Point[]=[];
  for(const col of centers){
    const bottom=fs[col-lo];
    for(let x=col-2;x<=col+2;x++){
      r.dig(x,floor,cs[x-lo]);r.rows[floor][x]='=';
      for(let y=bottom-(r.flatArenas?4:3);y>floor;y-=r.flatArenas?4:3)if(r.tile(x,y)==='.')r.rows[y][x]='=';
    }
    landings.push([col,bottom]);
  }
  r.gallery={name:r.chart.gallery,lo,hi,floor,landings};
  const center=Math.floor((lo+hi)/2);
  r.reward(center-2,floor,{kind:'weapon',id:rng.choice(r.chart.galleryWeapons),vortex_gallery:true});
  r.reward(center+2,floor,{kind:'cells',n:80+r.id*20,vortex_gallery:true});
  r.torches.push([lo+7,roof+2],[hi-7,roof+2]);
  r.decor=r.decor.filter(prop=>supported(r,prop));
  annex(r);
}
