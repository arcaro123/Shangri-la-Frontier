import type Phaser from 'phaser';
import {TILE} from '../world/region';
import {stoneMix} from './world-material';
import {terrainColors} from './terrain-colors';
import type {WallBay} from './terrain-backdrop';
import type {SceneryFootprint} from './story-scenery';

export type WallOpening={x:number;y:number;bottom:number;half:number;kind:'sealed'|'window'};
export type FortressWall=SceneryFootprint&{bay:WallBay;openings:WallOpening[];pillars:number[]};
const fort=terrainColors('fortalesa');
const clamp=(x:number,lo:number,hi:number)=>Math.max(lo,Math.min(hi,x));
const hash=(x:number,y:number)=>(Math.imul(x+329,73856093)^Math.imul(y+71,19349663))>>>0;

/** This is a room elevation: the same brief sets bricks, lintels, recesses,
 * window and buttress positions. It is not a sprite stacked on another wall. */
export function fortressElevation(bay:WallBay):FortressWall{
  const left=bay.left*TILE+3,right=bay.right*TILE-3,bottom=bay.base*TILE;
  const top=Math.max(bay.top*TILE+3,bottom-138),mid=(left+right)/2;
  const width=right-left,height=bottom-top;
  const sideWindows=width>=148&&height>=89;
  const sideHalf=clamp(Math.floor((width-90)/7),10,17);
  const spread=Math.min(Math.floor(width*.33),Math.floor(width/2)-14-sideHalf-7);
  const mainHalf=sideWindows?Math.min(29,spread-sideHalf-16):Math.min(29,Math.floor(width*.20));
  const openings:WallOpening[]=[{x:mid,kind:'sealed',half:mainHalf,
    y:top+Math.floor(height*.29),bottom:bottom-15}];
  if(sideWindows)for(const d of [-1,1]){
    openings.push({x:mid+d*spread,kind:'window',half:sideHalf,
      y:top+Math.floor(height*.16)+(d>0?4:0),bottom:bottom-32});
  }
  const pillars=[left+7,right-7];
  return {bay,left,right,top,bottom,openings,pillars};
}

export function selectFortressElevations(bays:readonly WallBay[],authored:readonly SceneryFootprint[]=[]):Map<WallBay,FortressWall>{
  const ranked=bays.filter(b=>b.right-b.left>=4&&b.base-b.top>=3)
    .slice().sort((a,b)=>Math.min(b.right-b.left,6)-Math.min(a.right-a.left,6)||a.seed%1009-b.seed%1009);
  const out=new Map<WallBay,FortressWall>();
  for(const b of ranked){
    const c=fortressElevation(b);
    if(authored.some(d=>c.left<d.right+4&&c.right>d.left-4&&c.top<d.bottom&&c.bottom>d.top))continue;
    if([...out.values()].some(d=>c.left<d.right+120&&c.right>d.left-120&&c.top<d.bottom+38&&c.bottom>d.top-38))continue;
    out.set(b,c);
    if(out.size===Math.min(8,Math.max(3,Math.floor(bays.length/34))))break;
  }
  return out;
}

export function openingBounds(o:WallOpening,padding=0):SceneryFootprint{
  return {left:o.x-o.half-padding,right:o.x+o.half+padding,top:o.y-padding,bottom:o.bottom+padding};
}
const inside=(x:number,y:number,o:WallOpening)=>{
  if(y<o.y||y>o.bottom)return false;
  const d=y-o.y,h=d<6?o.half-9:d<13?o.half-5:d<21?o.half-2:o.half;
  return Math.abs(x-o.x)<=h;
};
function points(o:WallOpening,expand=0){
  const {x,y,bottom}=o,w=o.half+expand;
  return [[x-w,bottom+expand],[x-w,y+21-expand],[x-w+3,y+13-expand],[x-w+7,y+6-expand],
    [x-w+10,y-expand],[x+w-10,y-expand],[x+w-7,y+6-expand],[x+w-3,y+13-expand],
    [x+w,y+21-expand],[x+w,bottom+expand]].map(([x,y])=>({x,y}));
}

export function paintFortressElevation(g:Phaser.GameObjects.Graphics,a:FortressWall){
  const {left,right,top,bottom,bay,openings,pillars}=a;
  const w=right-left,navy=stoneMix(fort.shade,0x101521,.49),stone=stoneMix(fort.wall,fort.face,.54);
  const paint=(c:number,opacity:number,x:number,y:number,w:number,h:number)=>{
    const l=clamp(Math.round(x),left,right),t=clamp(Math.round(y),top,bottom);
    const r=clamp(Math.round(x+w),left,right),b=clamp(Math.round(y+h),top,bottom);
    if(r>l&&b>t)g.fillStyle(c,opacity).fillRect(l,t,r-l,b-t);
  };
  // The main near wall already paints these world-aligned courses at 7/19/31.
  // Keep the new masonry on those levels, instead of framing a new rectangle.
  paint(stone,.71,left,top+9,w,bottom-top-9);
  for(let row=0,y=Math.ceil((top+8-7)/12)*12+7;y<bottom;y+=12,row++){
    paint(fort.shade,.72,left,y,w,1);
    paint(fort.edge,.29,left,y+1,w,1);
    for(let x=left+((row%2)*13+4);x<right-4;x+=26){
      const n=hash(x,y+bay.seed%977);
      paint(n%3?fort.wall:fort.face,.49,x+1,y+2,23,9);
      paint(fort.shade,.55,x,y+1,1,11);
      paint(fort.edge,.31,x+3+(n%9),y+3,4+n%7,1);
      if(n%4===0)paint(fort.shade,.41,x+7,y+8,6,2);
    }
  }
  // Old damage and loose stones decorate the wall itself, not another layer.
  for(let j=0;j<21;j++){
    const n=hash(bay.seed%1009,j),x=left+9+n%Math.max(1,w-18),y=top+17+(n>>>11)%Math.max(1,bottom-top-23);
    if(!openings.some(o=>inside(x,y,o)))paint(j%3?fort.shade:fort.gleam,j%3?.38:.22,x,y,2+n%5,1+n%2);
  }
  for(const o of openings){
    const seam=stoneMix(fort.edge,fort.shade,.24),dark=o.kind==='sealed'?navy:0x493630;
    g.fillStyle(navy,.94).fillPoints(points(o,7),true)
      .fillStyle(seam,.96).fillPoints(points(o,5),true)
      .fillStyle(fort.shade).fillPoints(points(o,2),true)
      .fillStyle(dark).fillPoints(points(o),true);
    for(let y=o.y+21;y<o.bottom;y+=11)for(const d of [-1,1]){
      const x=o.x+d*(o.half+3);
      paint(fort.shade,.71,x-3,y,6,1);
      paint(fort.gleam,.27,x-2,y+2,4,1);
    }
    for(const d of [-1,1])for(let n=0;n<3;n++) {
      const x=o.x+d*(o.half+2-n*3),y=o.y+16-n*5;
      paint(fort.shade,.66,x-1,y,2,4);
      paint(fort.gleam,.3,x,y-1,2,1);
    }
    if(o.kind==='sealed'){
      // Infill stone above and under the rusted bars. The masonry and sill
      // close the opening; there is no highlighted doorway or exit here.
      paint(0x282630,.93,o.x-o.half+2,o.bottom-21,o.half*2-4,17);
      for(let y=o.bottom-22;y<o.bottom-5;y+=7){
        paint(navy,.84,o.x-o.half+1,y,o.half*2-2,1);
        for(let x=o.x-o.half+9+(y%3)*3;x<o.x+o.half-3;x+=13)
          paint(navy,.62,x,y+1,1,6);
      }
      const topRail=o.y+20,lowRail=o.bottom-23;
      for(let x=-o.half+6;x<=o.half-5;x+=9){
        const broken=x>1&&x<12,end=broken?lowRail-16:lowRail+4;
        paint(navy,.9,o.x+x+2,topRail,5,end-topRail);
        paint(0x655059,.97,o.x+x,topRail,4,end-topRail);
        paint(0xa9826c,.75,o.x+x,topRail+3,1,end-topRail-2);
        // Hammers, rivets and oxidation identify solid iron under side light.
        for(let y=topRail+8;y<end-3;y+=9){
          paint(0x9b6954,.63,o.x+x+1,y,2,2);
          paint(navy,.63,o.x+x+2,y+2,1,2);
        }
        // The narrow cold bevel is bare iron; rust collects below a nick,
        // along the rain path, without turning every bar orange.
        const nick=topRail+12+hash(o.x+x,bay.seed%401)%9;
        if(nick+5<end){
          paint(0x513b36,.89,o.x+x+1,nick,2,1);
          paint(0xc49576,.66,o.x+x,nick+1,1,1);
          paint(0x805047,.76,o.x+x+1,nick+2,1,4);
        }
        if(broken){
          paint(0x978b89,.88,o.x+x-1,end-2,2,1);
          paint(0xa67a63,.76,o.x+x-1,end-1,3,1);
          paint(0x5f4851,.88,o.x+x-1,end-1,2,3);
        }else paint(0x9b6954,.68,o.x+x,topRail,3,2);
      }
      for(const y of [topRail+6,lowRail-6]){
        paint(navy,.96,o.x-o.half+2,y+1,o.half*2-4,5);
        paint(0x5a444a,.97,o.x-o.half+3,y,o.half*2-6,4);
        paint(0xb38266,.66,o.x-o.half+4,y,o.half*2-8,1);
        for(let x=-o.half+7;x<o.half-6;x+=8){
          paint(navy,.9,o.x+x,y+1,3,2);
          paint(0xb28e76,.64,o.x+x,y+1,1,1);
        }
      }
      paint(fort.edge,.62,o.x-o.half-6,o.bottom+1,o.half*2+12,3);
      paint(navy,.77,o.x-o.half-8,o.bottom+4,o.half*2+16,4);
      // A chipped sill and mineral streak below the iron, in the stone plane.
      const chip=Math.floor(o.x+o.half*.44);
      paint(navy,.85,chip,o.bottom+1,5,2);
      paint(fort.gleam,.44,chip-2,o.bottom,3,1);
      paint(fort.gleam,.31,chip+1,o.bottom+3,4,1);
      for(const x of [o.x-o.half+10,o.x+o.half-8]){
        paint(0x785a50,.46,x,o.bottom-2,2,6);
        paint(0x785a50,.29,x+1,o.bottom+5,1,5);
      }
    }else{
      // Warm spill is bounded by the side opening, never in the closed niche.
      const muted=0x9b6f53;
      paint(muted,.68,o.x-o.half+3,o.y+20,o.half*2-6,o.bottom-o.y-20);
      paint(0xc39570,.41,o.x-o.half+5,o.bottom-12,o.half*2-10,7);
      paint(fort.shade,.88,o.x-1,o.y+8,3,o.bottom-o.y-7);
      paint(fort.wall,.88,o.x-o.half+2,o.bottom-15,o.half*2-4,3);
      paint(fort.edge,.85,o.x-o.half-5,o.bottom,o.half*2+10,4);
      paint(fort.gleam,.42,o.x-o.half-3,o.bottom,o.half*2+6,1);
    }
  }
  for(const x of pillars){
    const h=bottom-top;
    paint(navy,.89,x-6,top+7,13,h-7);
    paint(fort.edge,.7,x-4,top+9,4,h-16);
    paint(fort.face,.69,x,top+12,5,h-20);
    for(let y=bottom-13;y>top+12;y-=14){
      paint(fort.shade,.73,x-6,y,13,2);
      paint(fort.gleam,.35,x-5,y+2,5,1);
    }
    paint(fort.shade,.95,x-7,bottom-8,15,7);
    paint(fort.gleam,.46,x-5,bottom-8,9,1);
  }
  paint(fort.shade,.82,left,bottom-4,w,4);
}
