import {TILE,type Region} from '../world/region';
import {stoneMix} from './world-material';
import {terrainColors,type Palette} from './terrain-colors';

export type ContactMap=Pick<Region,'grid'|'theme'>&Partial<Pick<Region,'torches'>>;
type Side='floor'|'roof';
type RGB=readonly [number,number,number,number];
export type Contact={x:number;y:number;side:Side;left:number;right:number;key:number;light:number;palette:Palette};
type Brush={fillStyle:(color:number,alpha?:number)=>Brush;fillRect:(x:number,y:number,w:number,h:number)=>unknown};
const rock=(r:ContactMap,tx:number,ty:number)=>r.grid[ty]?.[tx]==='#';
const snap=Math.round;

export function sceneryContact(r:ContactMap,x:number,y:number,side:Side):Contact{
  const roof=side==='roof',col=Math.floor(x/TILE),solid=Math.floor((y+(roof?-1:1))/TILE),room=solid+(roof?1:-1);
  let left=x,right=x;
  const fits=(i:number)=>rock(r,i,solid)&&r.grid[room]?.[i]==='.';
  if(fits(col)){
    let a=col,b=col;while(a>col-3&&fits(a-1))a--;while(b<col+3&&fits(b+1))b++;
    left=a*TILE+2;right=(b+1)*TILE-2;
  }
  let light=0;
  for(const [u,v] of r.torches??[]){
    const dx=u*TILE+TILE/2-x,dy=v*TILE+TILE/2-(y+(roof?20:-18));
    if(Math.abs(dx)>148||Math.abs(dy)>132)continue;
    const steps=Math.ceil(Math.hypot(dx,dy)/TILE);
    const startY=y+(roof?6:-6);
    let blocked=false;
    for(let i=1;i<steps;i++){
      const tx=Math.floor((x+dx*i/steps)/TILE);
      const ty=Math.floor((startY+(v*TILE+TILE/2-startY)*i/steps)/TILE);
      if(rock(r,tx,ty)){blocked=true;break;}
    }
    if(!blocked)light=Math.max(light,Math.max(0,1-Math.hypot(dx/148,dy/134)));
  }
  const key=(Math.imul(Math.floor(x)+61,7327141)^Math.imul(Math.floor(y)+83,1135519))>>>0;
  return {x,y,side,left,right,key,light,palette:terrainColors(r.theme)};
}

/** Borrow a small amount of wall colour and receive, never emit, nearby light. */
export function contactInks(base:RGB,c:Contact):RGB{
  const p=c.palette;
  return [
    stoneMix(base[0],p.shade,.25),
    stoneMix(stoneMix(base[1],p.wall,.18),0xc69b66,c.light*.10),
    stoneMix(stoneMix(base[2],p.edge,.18),0xdbaf77,c.light*.14),
    stoneMix(stoneMix(base[3],p.gleam,.12),0xe1b685,c.light*.13),
  ];
}

/** Irregular short touches, bounded by the actual seam. Never draws a ledge line. */
export function paintContact(g:Brush,c:Contact,x:number,span:number,weight=1){
  const roof=c.side==='roof',base=roof?c.y:c.y-1,p=c.palette;
  const l=Math.max(c.left,snap(x-span)),r=Math.min(c.right,snap(x+span));
  if(r-l<6)return;
  const dab=(color:number,a:number,start:number,y:number,w:number,h:number)=>{
    const a1=Math.max(l,start),b=Math.min(r,start+w);
    if(b>a1){g.fillStyle(color,a*weight).fillRect(a1,y,b-a1,h);}
  };
  const n=c.key%11;
  for(let i=0;i<5;i++){
    const u=snap(l+(r-l)*(i+.2+(n%3)*.09)/5);
    const w=4+(n+i*3)%8,k=i%2;
    dab(p.shade,.41,u,base+(roof?k:-k),w,2);
    dab(p.wall,.42,u+1,base+(roof?2+k:-2-k),w-1,2);
    dab(p.edge,.27,u+(n+i)%3,base+(roof?4+k:-4-k),Math.min(w-1,4),1);
    if(i%2===0)dab(p.gleam,.16+c.light*.12,u+2,base+(roof?5:-5),2,1);
  }
  if(p.detail==='timber'){
    for(const dir of [-1,1])dab(p.shade,.58,snap(x+dir*span*.44)-1,base+(roof?0:-3),2,4);
  }else if(p.detail==='roots'){
    for(const dir of [-1,1]){
      const u=snap(x+dir*span*.43);
      dab(p.edge,.42,u-2,base+(roof?2:-2),5,1);
      dab(p.edge,.3,u+dir,base+(roof?3:-3),2,1);
    }
  }else if(p.detail==='ice'||p.detail==='crystal'){
    for(let i=0;i<3;i++)dab(p.gleam,.27,snap(x+(i-1)*span*.51),base+(roof?i+2:-i-2),2,1);
  }
}
