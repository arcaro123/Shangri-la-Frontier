import type Phaser from 'phaser';
import {brass,ink,stoneMix} from '../rendering/world-material';
import {TILE} from '../world/region';

type Graphics=Phaser.GameObjects.Graphics;
type Site={x:number;y:number;variant:number};
export function sanctuaryWear(grid:string[],id:string,col:number,floor:number,stage:number){
  const n=Math.max(0,Math.min(3,stage)),x=col*TILE+16;
  const seed=[...id].reduce((h,c)=>Math.imul(h^c.charCodeAt(0),16777619)>>>0,2166136261);
  const ledges:Site[]=[],roots:Site[]=[],cracks:Site[]=[];
  const solid=(c:number,y:number)=>grid[y]?.[c]==='#';
  const air=(c:number,y:number)=>grid[y]?.[c]==='.';
  const soils=[-6,5,-4,4,-2,2,-1,1];
  for(let i=0;i<([8,5,2,0][n]);i++){
    const c=col+soils[i],variant=(seed+i*17)>>>0;
    for(const y of [floor,floor-1,floor+1]){
      if(!solid(c,y)||!air(c,y-1))continue;
      ledges.push({x:c*TILE+12+variant%8,y:y*TILE,variant});break;
    }
  }
  for(const [i,dx] of [-172,178,-108,113,-32,37].slice(0,[6,4,2,0][n]).entries()){
    const u=x+dx+(seed>>>(i*4)&7),c=Math.floor(u/TILE),variant=(seed+i*31)>>>0;
    // Roots start on the actual overhang. In a high hall use wall-grown
    // creepers connected to the rock at the foot, not hanging in empty air.
    for(let y=floor-3;y>=Math.max(1,floor-8);y--){
      if(!solid(c,y-1)||!air(c,y)||!air(c,y+1))continue;
      roots.push({x:u,y:y*TILE,variant});break;
    }
    const y=floor-3-(i%2);
    if(air(c,y))cracks.push({x:u,y:y*TILE,variant});
  }
  return {ledges,roots,cracks};
}

const moss=0x51683b,stem=0x324831,leaf=0x769056,rubble=0x66665b;
export function paintSanctuaryWear(g:Graphics,wear:ReturnType<typeof sanctuaryWear>,stage:number){
  for(const {x,y,variant} of wear.cracks){
    const d=variant%2?1:-1;
    const wet=0x293d39;
    for(let i=0;i<12;i++){
      const n=(Math.imul(variant+i,48271)>>>0),yy=y-13+i*3;
      const span=3+n%9,wx=x+(n>>>5)%10-6;
      g.fillStyle(wet,.28+n%4*.055).fillRect(wx,yy,span,2+n%3);
      if(i%3===1)g.fillStyle(moss,.28).fillRect(wx+1,yy+1,span-2,1);
    }
    g.lineStyle(2,ink,.96)
      .lineBetween(x,y-16,x+4*d,y-5).lineBetween(x+4*d,y-5,x-3*d,y+4)
      .lineBetween(x-3*d,y+4,x+2*d,y+12).lineBetween(x+2*d,y+12,x-2*d,y+26)
      .lineBetween(x-3*d,y+4,x-10*d,y-1).lineBetween(x+2*d,y+12,x+11*d,y+14);
    g.lineStyle(1,0x897d63,.62).lineBetween(x+3*d,y+13,x-d,y+24);
  }
  for(const {x,y,variant} of wear.roots){
    let tx=x,ty=y;
    const length=[57,37,23,0][stage]+variant%14;
    for(let i=0;i<length;i+=6){
      const nx=tx+((i+variant)%13<5?-3:2),ny=ty+6;
      g.lineStyle(i<12?3:2,stem,.96).lineBetween(tx,ty,nx,ny);
      g.fillStyle(moss,.96).fillRect(nx-(i%2?3:0),ny-3,4,2)
        .fillStyle(leaf,.80).fillRect(nx+1,ny-4,2,1);
      tx=nx;ty=ny;
    }
    g.fillStyle(stoneMix(stem,ink,.35),.96).fillRect(x-9,y,18,4);
  }
  for(const {x,y,variant} of wear.ledges){
    const wide=16+variant%6;
    g.fillStyle(ink,.55).fillRect(x-wide/2-2,y-2,wide+4,2);
    if((variant%3)!==1&&stage<2){
      g.fillStyle(rubble).fillRect(x-9,y-7,8,7).fillRect(x+4,y-4,6,4)
        .fillStyle(stoneMix(rubble,brass,.32),.75).fillRect(x-8,y-7,6,1);
    }
    for(let i=-Math.floor(wide/2);i<wide/2;i+=3){
      const h=2+((variant+i*53)>>>0)%6;
      g.fillStyle(moss,.90).fillRect(x+i,y-h,3,h)
        .fillStyle(leaf,.75).fillRect(x+i,y-h,2,1);
    }
    const d=(variant&1)?1:-1;
    g.lineStyle(2,stem,.85).lineBetween(x,y-1,x+d*4,y-10).lineBetween(x+d*4,y-10,x+d*8,y-15);
    g.fillStyle(leaf,.91).fillRect(x+d*4-2,y-12,5,2).fillRect(x+d*8-2,y-16,5,2);
  }
}
