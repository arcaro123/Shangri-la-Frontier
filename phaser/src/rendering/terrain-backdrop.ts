import type Phaser from 'phaser';
import {TILE,type Region} from '../world/region';

type BackdropMap=Pick<Region,'grid'|'w'|'h'|'theme'|'exterior'|'secrets'|'features'|'events'|'gallery'>;
type Palette={shade:number;wall:number;face:number;edge:number;gleam:number;detail:'stone'|'roots'|'timber'|'ice'|'crystal'};
const palettes:Record<string,Palette>={
  coves:{shade:0x101822,wall:0x243341,face:0x344653,edge:0x4c5b61,gleam:0x81918e,detail:'stone'},
  mines:{shade:0x171820,wall:0x362b2d,face:0x4a3834,edge:0x675044,gleam:0x9b7758,detail:'timber'},
  gel:{shade:0x091b2b,wall:0x1d3b52,face:0x305774,edge:0x4d788a,gleam:0x8db6bc,detail:'ice'},
  panta:{shade:0x101d20,wall:0x263e39,face:0x384944,edge:0x4f634a,gleam:0x718365,detail:'roots'},
  cripta:{shade:0x181725,wall:0x382d43,face:0x483a50,edge:0x61556c,gleam:0x968283,detail:'stone'},
  cristall:{shade:0x14162d,wall:0x2d3051,face:0x393e61,edge:0x56527c,gleam:0x9086b3,detail:'crystal'},
  fortalesa:{shade:0x141821,wall:0x3a3b46,face:0x4c4751,edge:0x625861,gleam:0x9c8175,detail:'stone'},
  tron:{shade:0x211521,wall:0x42303c,face:0x59414a,edge:0x6a4c55,gleam:0xa77b75,detail:'stone'}
};

const hash=(x:number,y:number)=>(Math.imul(x+971,73856093)^Math.imul(y+347,19349663))>>>0;
const rock=(r:BackdropMap,x:number,y:number)=>(r.grid[y]?.[x]??'#')==='#';
const outside=(r:BackdropMap,x:number)=>!!r.exterior&&x>=r.exterior[0]&&x<r.exterior[1];
const hidden=(r:BackdropMap,x:number,y:number)=>r.secrets.some(s=>(s.areas??[s.bounds]).some(([a,b,w,h])=>x>=a&&x<a+w&&y>=b&&y<b+h));

export interface WallBay {left:number;right:number;base:number;top:number;seed:number}
export function terrainBays(r:BackdropMap):WallBay[]{
  const bays:WallBay[]=[];
  for(let y=2;y<r.h-1;y++){
    let left=0;
    while(left<r.w){
      while(left<r.w&&(!rock(r,left,y)||rock(r,left,y-1)||outside(r,left)))left++;
      let right=left;
      while(right<r.w&&rock(r,right,y)&&!rock(r,right,y-1)&&!outside(r,right))right++;
      if(right-left>=3){
        const count=Math.ceil((right-left)/7);
        for(let i=0;i<count;i++){
          const a=left+Math.floor((right-left)*i/count),b=left+Math.floor((right-left)*(i+1)/count);
          if(b-a<3)continue;
          let top=y;
          scan: while(top>Math.max(1,y-9)){
            for(let x=a;x<b;x++)if(rock(r,x,top-1)||hidden(r,x,top-1))break scan;
            top--;
          }
          if(y-top<2)continue;
          if(r.gallery&&Math.abs(r.gallery.floor-y)<=1&&a<r.gallery.hi&&b>r.gallery.lo)continue;
          if([...(r.features??[]),...(r.events??[])].some(f=>f.x>=(a-.6)*TILE&&f.x<(b+.6)*TILE&&Math.abs(f.y-y*TILE)<48))continue;
          bays.push({left:a,right:b,base:y,top,seed:hash(a,y)});
        }
      }
      left=Math.max(left+1,right);
    }
  }
  return bays;
}

/** Fixed world-space wall relief behind actors, collision and platform art.
 * A footprint fits its floor and ceiling; the sky stays a separate far layer. */
export class TerrainBackdrop{
  private readonly g:Phaser.GameObjects.Graphics;
  private readonly bays:WallBay[];
  private readonly p:Palette;
  constructor(scene:Phaser.Scene,private readonly r:BackdropMap){
    this.g=scene.add.graphics().setDepth(-10);
    this.p=palettes[r.theme]??palettes.coves;
    this.bays=terrainBays(r);
  }
  draw(tx:number,ty:number){
    const {r,p,g}=this;
    g.clear();
    // Floor/ceiling recession and wall grain follow each column instead of
    // sliding like the distant sky. Leave actual open-air sections untouched.
    for(let y=ty;y<=ty+12;y++)for(let x=tx;x<=tx+20;x++){
      if(outside(r,x)||rock(r,x,y))continue;
      const X=x*TILE,Y=y*TILE,n=hash(x,y),low=rock(r,x,y+1),high=rock(r,x,y-1);
      const side=rock(r,x-1,y)?-1:rock(r,x+1,y)?1:0;
      g.fillStyle(p.wall,.40).fillRect(X,Y,TILE,TILE);
      if(low||high){
        const s=low?Y+TILE:Y;
        g.fillStyle(p.shade,.72).fillRect(X,low?s-10:s,32,10)
          .fillStyle(p.shade,.35).fillRect(X,low?s-19:s+10,32,9);
      }
      if(side){
        const s=side<0?X:X+TILE;
        g.fillStyle(p.shade,.51).fillRect(side<0?s:s-9,Y,9,32);
      }
      for(let j=0;j<2;j++){
        const a=(n>>>(j*7))&15,b=(n>>>(j*7+4))&15;
        g.fillStyle(j?p.edge:p.shade,j?.21:.27).fillRect(X+2+a,Y+3+b*1.5,2+(n>>>(j*3)&7),j?1:2);
      }
    }
    for(const b of this.bays){
      if(b.right<tx||b.left>tx+21||b.base<ty||b.top>ty+13)continue;
      this.bay(b);
    }
  }
  private bay(b:WallBay){
    const {g,p}=this,base=b.base*TILE,x=b.left*TILE+10,w=(b.right-b.left)*TILE-20;
    // In short corridors read as masonry or sediment; in taller cavities a
    // recessed arch, root or mineral seam creates an actual sense of depth.
    const h=Math.min((b.base-b.top)*TILE-5,56+b.seed%59),y=base-h,mid=x+w/2;
    const stone=p.detail==='stone'||p.detail==='timber', short=h<68;
    if(stone&&!(this.r.theme==='coves'&&b.seed%5>=2)){
      const shape=[{x,y:base},{x,y:y+19},{x:x+11,y:y+19},{x:x+11,y:y+10},{x:x+26,y},{x:x+w-26,y},{x:x+w-11,y:y+10},{x:x+w-11,y:y+19},{x:x+w,y:y+19},{x:x+w,y:base}];
      g.fillStyle(p.edge,.43).fillPoints(shape,true);
      g.fillStyle(p.shade,.76).fillPoints(shape.map(pt=>({x:mid+(pt.x-mid)*.81,y:base+(pt.y-base)*.89})),true);
      g.fillStyle(p.wall,.50).fillRect(x+14,base-10,w-28,10);
      for(let i=base-16;i>y+21;i-=12){
        g.fillStyle(p.edge,.27).fillRect(x-2,i,12,2).fillRect(x+w-10,i,12,2);
        // Uneven running bond in the recessed wall; no ruler-straight bands.
        for(let j=0;j<4;j++){
          const n=hash(b.seed%1151+i,j),a=x+16+j*(w-32)/4+n%8;
          g.fillStyle(p.face,.27).fillRect(a,i,6+n%11,1)
            .fillStyle(p.edge,.18).fillRect(a+2,i+1,1,3+n%5);
        }
      }
      for(let j=0;j<14;j++){
        const n=hash(b.seed%801,j),side=n%2?x+1:x+w-9,i=y+22+n%Math.max(1,h-25);
        g.fillStyle(j%3?p.shade:p.gleam,j%3?.38:.23).fillRect(side+(n>>>8)%5,i,2+n%4,1+n%2);
      }
      g.fillStyle(p.gleam,.17).fillRect(x+26,y+1,w-52,2).fillRect(x+2,base-17,2,12);
      if(p.detail==='timber'){
        g.fillStyle(p.face,.75).fillRect(x+7,y+16,5,h-16).fillRect(x+w-12,y+16,5,h-16)
          .fillRect(x+4,y+15,w-8,6);
      }
      return;
    }
    const root=p.detail==='roots', natural=this.r.theme==='coves';
    if(natural){
      const x1=x+w*.26,x2=x+w*.74;
      g.fillStyle(p.shade,.72).fillPoints([{x,y:base},{x:x+2,y:y+h*.68},{x:x1-10,y:y+h*.53},{x:x1,y:y+8},{x:x2-11,y:y+3},{x:x2+6,y:y+h*.22},{x:x+w-9,y:y+h*.61},{x:x+w,y:base}],true);
      g.fillStyle(p.face,.42).fillTriangle(x,base,x1,y+8,x1-4,base);
    }
    for(let i=0;i<(short?2:4);i++){
      const n=hash(b.seed%923,i),t=x+12+(n%Math.floor(w-22)),k=.28+(n%51)/100;
      const tip=y+h*(1-k);
      if(natural){
        g.fillStyle(p.edge,.30).fillTriangle(t-8,base,t-2,tip,t+7,base);
      }else if(root){
        g.lineStyle(2+(n%4),p.shade,.81).strokePoints([{x:t,y},{x:t+7,y:y+h*.34},{x:t-7,y:y+h*.62},{x:t-2,y:base}],false);
        g.lineStyle(1,p.edge,.53).strokePoints([{x:t+4,y},{x:t+9,y:y+h*.32},{x:t-4,y:y+h*.63}],false);
      }else{
        g.fillStyle(p.shade,.63).fillTriangle(t-9,base,t+7,tip,t+19,base)
          .fillStyle(p.edge,.47).fillTriangle(t-3,base,t+7,tip,t+10,base)
          .fillStyle(p.gleam,.28).fillTriangle(t+5,tip+10,t+9,tip,t+11,base-5);
      }
    }
  }
}
