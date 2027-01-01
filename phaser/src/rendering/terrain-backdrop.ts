import {cartLantern,cartLightAt,cartLanternReach} from './cart-lantern';
import type {BiomeHazard} from '../world/biome-hazards';
import {surfacePatina} from './vista-materials';
import {wallCourses} from './wall-surface';
import {ScenerySpacing} from './scenery-spacing';
import {biomeVistas,paintVista,prepareFortressBays,prepareFortressPiers,spaceVista,underVista,type Vista} from './biome-vistas';
import {InlaidScenery} from './inlaid-scenery';
import {paintFortressElevation,selectFortressElevations,type FortressWall} from './fortress-masonry';
import type Phaser from 'phaser';
import {TILE,type Region} from '../world/region';
import {terrainColors,type Palette} from './terrain-colors';
import {ink,stoneMix} from './world-material';
import {BiomeAmbience,type WallLight} from './biome-ambience';
import {ceilingDetails,CeilingScenery} from './ceiling-detail';
import {BiomeFloorDetail} from './biome-decor';
import {collidesWithArchitecture,placeStoryScenery,storyFootprint,type SceneryFootprint} from './story-scenery';
import {doorSettings,LivingScenery,paintDoorSetting,type PortalSetting} from './living-scenery';

type BackdropMap=Pick<Region,'grid'|'w'|'h'|'theme'|'exterior'|'secrets'|'features'|'events'|'gallery'>;

const hash=(x:number,y:number)=>(Math.imul(x+971,73856093)^Math.imul(y+347,19349663))>>>0;
const rock=(r:BackdropMap,x:number,y:number)=>(r.grid[y]?.[x]??'#')==='#';
const open=(r:BackdropMap,x:number,y:number)=>r.grid[y]?.[x]==='.';
const outside=(r:BackdropMap,x:number)=>!!r.exterior&&x>=r.exterior[0]&&x<r.exterior[1];
const spanForWear=(width:number)=>Math.min(54,width*.30);
const masonry=(theme:string)=>['cripta','fortalesa','tron'].includes(theme);
const strata=(theme:string)=>theme==='coves'||theme==='gel'||theme==='cristall';
const hidden=(r:BackdropMap,x:number,y:number)=>r.secrets.some(s=>(s.areas??[s.bounds]).some(([a,b,w,h])=>x>=a&&x<a+w&&y>=b&&y<b+h));

export interface WallBay {left:number;right:number;base:number;top:number;seed:number}
export function terrainBays(r:BackdropMap,doors:PortalSetting[]=[]):WallBay[]{
  const bays:WallBay[]=[];
  for(let y=2;y<r.h-1;y++){
    let left=0;
    while(left<r.w){
      while(left<r.w&&(!rock(r,left,y)||!open(r,left,y-1)||outside(r,left)))left++;
      let right=left;
      while(right<r.w&&rock(r,right,y)&&open(r,right,y-1)&&!outside(r,right))right++;
      if(right-left>=3){
        const count=Math.ceil((right-left)/7);
        for(let i=0;i<count;i++){
          const a=left+Math.floor((right-left)*i/count),b=left+Math.floor((right-left)*(i+1)/count);
          if(b-a<3)continue;
          let top=y;
          scan: while(top>Math.max(1,y-9)){
            for(let x=a;x<b;x++)if(!open(r,x,top-1)||hidden(r,x,top-1))break scan;
            top--;
          }
          if(y-top<2)continue;
          if(r.gallery&&Math.abs(r.gallery.floor-y)<=1&&a<r.gallery.hi&&b>r.gallery.lo)continue;
          if([...(r.features??[]),...(r.events??[])].some(f=>f.x>=(a-.6)*TILE&&f.x<(b+.6)*TILE&&Math.abs(f.y-y*TILE)<48))continue;
          if(doors.some(d=>a*TILE<d.right+18&&b*TILE>d.left-18&&Math.abs(d.y-y*TILE)<48))continue;
          bays.push({left:a,right:b,base:y,top,seed:hash(a,y)});
        }
      }
      left=Math.max(left+1,right);
    }
  }
  return bays;
}

function windowGeometry(b:WallBay){
  const base=b.base*TILE,left=b.left*TILE+4,right=b.right*TILE-4,h=(b.base-b.top)*TILE;
  const top=base-Math.min(h-6,146),mid=(left+right)/2;
  const window=top+Math.min(32,Math.floor((base-top)*.34));
  const bottom=base-Math.min(28,Math.max(13,(base-top)*.18));
  const count=right-left>=150&&h>=96?2:1,span=count===2?27:0;
  const panes=bottom-window>=24?Array.from({length:count},(_,j)=>({
    cx:mid+(j*2+1-count)*span,w:count===2?18:Math.min(26,(right-left)*.29),
  })):[];
  return {base,left,right,top,mid,window,bottom,panes};
}
function mineGeometry(b:WallBay){
  const base=b.base*TILE,x=b.left*TILE+6,r=b.right*TILE-6;
  return {base,x,r,top:Math.max(b.top*TILE+3,base-137)};
}
/** The same coordinates used to paint the architectural silhouettes. */
export function architecturalFootprints(theme:string,bays:readonly WallBay[]):SceneryFootprint[]{
  const out:SceneryFootprint[]=[];
  for(const b of bays){
    if(masonry(theme)){
      const {base,left,right,top,window}=windowGeometry(b);
      out.push({left:left-2,right:right+2,top:Math.min(top+8,window-5),bottom:base});
    }else if(theme==='mines'){
      const {base,x,r,top}=mineGeometry(b);
      out.push({left:x-4,right:r+4,top,bottom:base});
    }
  }
  return out;
}

/** Ambient window light shares the exact plan used by the wall renderer. */
export function wallLightSources(bays:readonly WallBay[],integrated:ReadonlyMap<WallBay,FortressWall>,neutral:ReadonlySet<WallBay>){
  const marks=new Map<WallBay,WallLight[]>();
  for(const b of bays){
    if(neutral.has(b))continue;
    const c=integrated.get(b);
    if(c){
      marks.set(b,c.openings.filter(o=>o.kind==='window').map(o=>({x:o.x,y:o.y+22})));
    }else{
      const g=windowGeometry(b);
      marks.set(b,g.panes.map(o=>({x:o.cx,y:g.window+22})));
    }
  }
  return marks;
}

export function storyWallPlan(r:Region,bays:WallBay[],doors:PortalSetting[],authored:readonly SceneryFootprint[],spacing?:ScenerySpacing){
  const framed=bays.map(b=>({b,marks:architecturalFootprints(r.theme,[b])})).filter(x=>x.marks.length);
  const neutral=new Set<WallBay>(),placed=new ScenerySpacing(authored);
  // A complete facade, not only its two legs, owns its wall pocket.
  // Leave some quiet wall between repeats even on one long shelf.
  for(const {b,marks} of [...framed].sort((a,b)=>a.b.seed%1009-b.b.seed%1009)){
    const gap=r.theme==='mines'?38:22;
    if(marks.some(o=>!placed.clear(o,gap)))neutral.add(b);
    else for(const o of marks)placed.reserve(o);
  }
  const footprints=()=>[...authored,...framed.flatMap(x=>neutral.has(x.b)?[]:x.marks)];
  let stories=placeStoryScenery(r,doors,footprints(),spacing);
  const sector=(p:{tx:number})=>Math.floor(p.tx*5/r.w);
  const settled=()=>stories.length>=10&&new Set(stories.map(sector)).size>=3;
  // If a wall is too busy, reserve whole quiet pockets instead of squeezing
  // a grate into a window. Those pockets keep the ordinary wall texture.
  // Never remove a window/column at a portal or one from an authored sprite.
  if(!settled()&&framed.length){
    const used=new Set(stories.map(sector));
    const bare=placeStoryScenery(r,doors,authored,spacing).slice().sort((a,b)=>Number(used.has(sector(a)))-Number(used.has(sector(b))));
    for(const p of bare){
      if(stories.some(q=>Math.abs(p.x-q.x)<70&&Math.abs(p.y-q.y)<55))continue;
      let changed=false;
      for(const {b,marks} of framed)if(!neutral.has(b)&&marks.some(m=>collidesWithArchitecture(p,m))){
        neutral.add(b);changed=true;
      }
      if(changed){
        stories=placeStoryScenery(r,doors,footprints(),spacing);
        if(settled())break;
      }
    }
  }
  return {stories,neutral,footprints:footprints()};
}

/** Fixed world-space wall relief behind actors, collision and platform art.
 * A footprint fits its floor and ceiling; the sky stays a separate far layer. */
export class TerrainBackdrop{
  private readonly g:Phaser.GameObjects.Graphics;
  private readonly cartLight?:Phaser.GameObjects.Graphics;
  private readonly cartRim?:Phaser.GameObjects.Graphics;
  private readonly bays:WallBay[];
  private readonly neutral:Set<WallBay>;
  private readonly vistas:Vista[];
  readonly fortressWalls:Map<WallBay,FortressWall>;
  private readonly p:Palette;
  private readonly doors:PortalSetting[];
  readonly living:LivingScenery;
  readonly atmosphere:BiomeAmbience;
  readonly ceiling:CeilingScenery;
  readonly floorDetails:BiomeFloorDetail;
  readonly inlaid:InlaidScenery;
  constructor(scene:Phaser.Scene,private readonly r:Region,footprints:readonly SceneryFootprint[]=[],spacing?:ScenerySpacing){
    this.g=scene.add.graphics().setDepth(-10);
    if(r.theme==='mines'){
      // Wall figures, ropes and actors stand in front of this material pass.
      this.cartLight=scene.add.graphics().setDepth(-9.98);
      this.cartRim=scene.add.graphics().setDepth(-6.80);
    }
    this.p=terrainColors(r.theme);
    this.doors=doorSettings(r);
    this.vistas=biomeVistas(r);
    const supports=new Map<Vista,SceneryFootprint[]>();
    if(spacing){
      for(const d of this.doors)spacing.reserve({left:d.left-6,right:d.right+6,top:Math.min(d.top,d.y-142),bottom:d.y});
      for(const v of this.vistas)if(v.kind===6)supports.set(v,prepareFortressPiers(v,spacing,r.grid));
    }
    this.bays=terrainBays(r,this.doors).filter(b=>!underVista(b,this.vistas));
    const fortress=r.theme==='fortalesa'?selectFortressElevations(this.bays,footprints):new Map<WallBay,FortressWall>();
    // Leave plain masonry where a window would cross a door or large mural.
    // The full elevation is paintable only when it fits its own bay.
    if(spacing)for(const [b,f] of fortress)if(!spacing.clear(f))fortress.delete(b);
    this.fortressWalls=fortress;
    if(spacing)this.bays=this.bays.filter(b=>fortress.has(b)||architecturalFootprints(r.theme,[b]).every(o=>spacing.clear(o)));
    const layout=storyWallPlan(r,this.bays.filter(b=>!fortress.has(b)),this.doors,[...footprints,...fortress.values()],spacing);
    this.neutral=layout.neutral;
    // The old standalone grate is superseded by the one recessed in this wall.
    const scenery=this.fortressWalls.size>=2?layout.stories.filter(p=>!p.scene.props.some(prop=>prop[0]==='grate')):layout.stories;
    let stories=scenery;
    if(spacing){
      for(const v of fortress.values())spacing.reserve(v);
      for(const b of this.bays)if(!fortress.has(b)&&!this.neutral.has(b))
        for(const f of architecturalFootprints(r.theme,[b]))spacing.reserve(f);
      stories=scenery.filter(p=>spacing.addAccent(storyFootprint(p),2.1));
      const storyBoxes=stories.map(storyFootprint);
      for(const v of this.vistas){
        if(v.kind!==6)spaceVista(v,spacing,[...footprints,...storyBoxes],r.grid);
        else prepareFortressBays(v,spacing,r.grid,supports.get(v)??[]);
      }
    }
    this.inlaid=new InlaidScenery(r,stories);
    const roof=ceilingDetails(r,this.doors,spacing);
    this.ceiling=new CeilingScenery(scene,r,this.doors,roof);
    this.floorDetails=new BiomeFloorDetail(scene,r,this.doors,roof,spacing);
    this.atmosphere=new BiomeAmbience(scene,r,this.bays,wallLightSources(this.bays,this.fortressWalls,this.neutral));
    this.living=new LivingScenery(scene,r,this.bays,this.doors,spacing);
  }
  draw(tx:number,ty:number,cols=20,rows=12){
    const {r,p,g}=this;
    g.clear();
    const patina={
      box:(c:number,x:number,y:number,w:number,h:number,alpha?:number)=>g.fillStyle(c,alpha).fillRect(x,y,w,h),
      shape:(c:number,xy:number[],alpha?:number)=>g.fillStyle(c,alpha)
        .fillPoints(Array.from({length:xy.length/2},(_,i)=>({x:xy[i*2],y:xy[i*2+1]})),true)
    };
    // Floor/ceiling recession and wall grain follow each column instead of
    // sliding like the distant sky. Leave actual open-air sections untouched.
    for(let y=ty;y<=ty+rows;y++)for(let x=tx;x<=tx+cols;x++){
      if(outside(r,x)||rock(r,x,y))continue;
      const X=x*TILE,Y=y*TILE,n=hash(x,y),low=rock(r,x,y+1),high=rock(r,x,y-1);
      const side=rock(r,x-1,y)?-1:rock(r,x+1,y)?1:0;
      let roof=0,floor=0;
      for(let d=1;d<=10&&(!roof||!floor);d++){
        if(!roof&&rock(r,x,y-d))roof=d;
        if(!floor&&rock(r,x,y+d))floor=d;
      }
      const built=masonry(r.theme),mine=p.detail==='timber',natural=strata(r.theme);
      // The near wall is a cutaway: tight corridors have more stone and
      // tall chambers show more of the far cavern. Changes follow the roof.
      const close=roof>0&&floor>0?Math.max(0,1-(roof+floor)/16):0;
      const wall=stoneMix(p.wall,p.face,close*.51);
      // Close shafts keep their timber; broad galleries look through it
      // into the newly painted workings. The beam placements stay solid.
      const mineWood=.26+.74*close;
      const stoneFace=.45+.45*close;
      g.fillStyle(wall,built?stoneFace:mine?.10+.36*mineWood:.23+close*.44).fillRect(X,Y,TILE,TILE);
      if(built){
        wallCourses(g,p,X,Y,TILE,TILE,.25+.75*close);
      }else if(mine){
        const seam=4+(x*7%13),board=hash(x,73),tone=stoneMix(p.wall,p.face,(board%17)/32);
        g.fillStyle(tone,.49*mineWood).fillRect(X,Y,TILE,TILE)
          .fillStyle(p.shade,.57*mineWood).fillRect(X+seam,Y,2,32).fillRect(X+seam+14,Y,1,32)
          .fillStyle(p.edge,.31*mineWood).fillRect(X+seam+2,Y,2,32)
          .fillStyle(p.shade,.18*mineWood).fillRect(X+seam+4,Y,4,32);
        // Long, intermittent grain wraps across the same board but never
        // juts out enough to look like a nail the player can interact with.
        const gy=4+n%8,gx=seam+7+(board>>>13)%4;
        if(n%3!==0)g.fillStyle(p.edge,.38*mineWood).fillRect(X+gx,Y+gy,1,11+n%9)
          .fillStyle(p.shade,.42*mineWood).fillRect(X+gx+1,Y+gy+5,1,8+n%6);
      }else if(natural){
        // Sparse strata tie in to the slope at the closest ceiling/floor.
        // Deep gaps leave the parallax geology visible instead of painting a grid.
        const tilt=n%13,face=stoneMix(p.face,p.wall,.27);
        if(roof===1||floor===1||n%7<2){
          const yy=floor===1?Y+TILE:roof===1?Y:Y+17;
          const sign=floor===1?-1:1;
          g.fillStyle(face,.39).fillPoints([{x:X,y:yy},{x:X,y:yy+sign*7},
            {x:X+8,y:yy+sign*(tilt+7)},{x:X+22,y:yy+sign*(tilt+2)},{x:X+32,y:yy+sign*7},
            {x:X+32,y:yy}],true)
            .fillStyle(p.shade,.38).fillRect(X+7,yy+sign*(tilt+6),11,2);
        }
        if(n%7===0)g.fillStyle(p.gleam,.23).fillRect(X+18,Y+13,7,2).fillRect(X+15,Y+15,4,1);
      }
      // A wall vein is pinned to the ceiling boundary and continues into
      // the cell below only where the two cells are actually open.
      if(p.detail==='ice'||p.detail==='crystal'){
        const anchor=high?y:!rock(r,x,y-1)&&rock(r,x,y-2)?y-1:-1;
        if(anchor>=0){
          const seed=hash(x,anchor),dx=(seed>>>5)%16+7,reach=18+(seed%34);
          const from=(y-anchor)*TILE,depth=Math.min(TILE,reach-from);
          if(depth>0){
            g.fillStyle(p.shade,.36).fillRect(X+dx-4,Y,9,depth);
            for(let step=0;step<depth;step+=5){
              const strip=Math.max(1,7-Math.floor((from+step)*.14)),yy=Y+step;
              g.fillStyle(p.face,.53).fillRect(X+dx-Math.floor(strip/2),yy,strip,Math.min(5,depth-step))
                .fillStyle(p.gleam,.24).fillRect(X+dx-Math.floor(strip/2),yy,1,Math.min(5,depth-step));
            }
          }
        }
      }
      if(low||high){
        // Three pixel steps bind the recess to the exact floor/ceiling,
        // without masking a tile when a narrow passage has both.
        for(const down of [true,false]){
          if(down?!low:!high)continue;
          const s=down?Y+TILE:Y,depth=low&&high?7:13;
          const sh=stoneMix(p.shade,ink,.25);
          g.fillStyle(sh,.83).fillRect(X,down?s-4:s,32,4)
            .fillStyle(sh,.55).fillRect(X,down?s-8:s+4,32,4);
          if(depth>8)g.fillStyle(sh,.28).fillRect(X,down?s-depth:s+8,32,depth-8);
          for(let j=0;j<3;j++){
            const l=2+((n>>>(j*7))&7),d=2+((n>>>(j*5))&3);
            g.fillStyle(sh,.42).fillRect(X+j*10+1,down?s-8-d:s+8,l,d);
          }
        }
      }
      if(side){
        const s=side<0?X:X+TILE;
        g.fillStyle(p.shade,.51).fillRect(side<0?s:s-9,Y,9,32);
      }
      // Small stone beds run across tile seams in built biomes; in
      // organic areas the same detail breaks into chipped strata.
      const grain=n%4;
      if((n%11===2||(high||low)&&n%9===1)&&!hidden(r,x,y))surfacePatina(patina,r.theme,X,Y,n);
      if(built||grain<2){
        const off=12+(y%3)*3;
        const gx=(n>>>12)%13,gw=built?17+grain*3:9+grain*5;
        g.fillStyle(p.shade,built?.51:.23).fillRect(X+gx,Y+off,Math.min(32-gx,gw),1)
          .fillStyle(p.face,built?.40:.26).fillRect(X+gx+1,Y+off-1,Math.min(30-gx,gw-2),1);
      }
      if(built&&(n%3!==0||side!==0)){
        const a=4+(n>>>7)%12,b=9+(n>>>11)%13;
        g.fillStyle(p.shade,.30).fillRect(X+a,Y+b,14,2).fillRect(X+a+4,Y+b+2,9,2)
          .fillStyle(p.face,.24).fillRect(X+a+1,Y+b-1,12,1);
      }
      for(let j=0;j<2;j++){
        const a=(n>>>(j*7))&15,b=(n>>>(j*7+4))&15;
        g.fillStyle(j?p.edge:p.shade,j?.21:.27).fillRect(X+2+a,Y+3+b*1.5,2+(n>>>(j*3)&7),j?1:2);
      }
    }
    for(const b of this.bays){
      if(b.right<tx||b.left>tx+21||b.base<ty||b.top>ty+13||this.neutral.has(b))continue;
      const fortress=this.fortressWalls.get(b);
      if(fortress)paintFortressElevation(g,fortress);
      else if(masonry(r.theme))this.windowBay(b);
      else if(p.detail==='timber')this.mineBay(b);
      else this.bay(b);
    }
    for(const v of this.vistas)if(v.x+v.w/2>=tx*TILE&&v.x-v.w/2<=(tx+21)*TILE&&v.y>=ty*TILE&&v.y-v.h<=(ty+13)*TILE)paintVista(g,v);
    this.floorDetails.drawInlaid(g,tx*TILE,ty*TILE);
    this.inlaid.draw(g,tx*TILE,ty*TILE);
    for(const d of this.doors)if(d.right>=tx*TILE-10&&d.left<=(tx+21)*TILE+10&&d.y>=ty*TILE&&d.top<=(ty+13)*TILE)paintDoorSetting(g,d);
  }
  /** Local reflections, painted only into existing timber and collision
   * surfaces rather than an overlay across actors, sky, or interfaces. */
  drawCartLight(hazards:readonly BiomeHazard[],left:number,top:number){
    const wall=this.cartLight?.clear(),rim=this.cartRim?.clear(),{r}=this;
    if(!wall||!rim)return;
    for(const o of hazards){
      if(o.kind!=='cart'||o.px<left-205||o.px>left+845||o.py<top-104||o.py>top+480)continue;
      const light=cartLantern(o);
      if(!light||light.power<.015)continue;
      const shade=(x:number,y:number)=>cartLightAt(light,x,y,r.grid);
      const low=Math.floor((light.x-(light.dir>0?48:cartLanternReach))/TILE);
      const high=Math.floor((light.x+(light.dir>0?cartLanternReach:48))/TILE);
      for(let x=Math.max(0,low);x<=Math.min(r.w-1,high);x++){
        if(outside(r,x))continue;
        const X=x*TILE,seam=4+(x*7%13);
        for(let y=Math.max(1,Math.floor((light.y-160)/TILE));y<=Math.min(r.h-1,Math.floor((light.y+160)/TILE));y++){
          const Y=y*TILE;
          if(open(r,x,y)){
            // These are the seams cut by the static wall painter above.
            for(let dy=0;dy<TILE;dy+=8){
              const gain=shade(X+seam+4,Y+dy+4);
              if(gain<.035)continue;
              wall.fillStyle(0xd98648,gain*.22).fillRect(X,Y+dy,TILE,8)
                .fillStyle(0xf6b663,gain*.49).fillRect(X+seam+2,Y+dy,2,8)
                .fillStyle(0xffcb81,gain*.25).fillRect(X+seam+13,Y+dy,1,7);
            }
          }else if(rock(r,x,y)&&open(r,x,y-1)){
            for(let dx=0;dx<TILE;dx+=8){
              const gain=shade(X+dx+4,Y-1);
              if(gain<.05)continue;
              rim.fillStyle(0xd59455,gain*.36).fillRect(X+dx,Y+1,8,2)
                .fillStyle(0xffce8a,gain*.68).fillRect(X+dx,Y,8,1);
            }
          }
        }
      }
      for(const b of this.bays){
        if(b.right<low||b.left>high||this.neutral.has(b))continue;
        const {base,x,r:right,top:roof}=mineGeometry(b);
        if(roof>light.y+103||base<light.y-112)continue;
        for(const a of [x+4,right-4]){
          const face=a+(light.x>a?2:-2);
          for(let yy=Math.max(roof+10,Math.floor((light.y-96)/8)*8);yy<base-6;yy+=8){
            const gain=shade(face,yy+3),h=Math.min(8,base-6-yy);
            if(gain<.04)continue;
            wall.fillStyle(0xe59a57,gain*.49).fillRect(a-3,yy,6,h)
              .fillStyle(0xffd18a,gain*.72).fillRect(face,yy,1,h);
          }
        }
      }
    }
  }
  // Room-scale stonework. Every column and sill ends on the same walkable
  // floor as the map and fits within the ceiling/wall clearance of its bay.
  private windowBay(b:WallBay){
    const {g,p,r}=this,{base,left,right,top,mid,window,bottom,panes}=windowGeometry(b);
    const torch=r.theme==='tron'?0xd89a57:r.theme==='cripta'?0x756ba3:0xa47357;
    const dark=stoneMix(p.shade,ink,.18);
    g.fillStyle(dark,.94).fillRect(left,top+14,right-left,base-top-14)
      .fillStyle(p.face,.79).fillRect(left+9,top+19,right-left-18,base-top-19);
    const stepped=(x:number,y:number,w:number,bottom:number)=>{
      return [{x:x-w,y:bottom},{x:x-w,y:y+18},{x:x-w+5,y:y+18},{x:x-w+5,y:y+10},
        {x:x-5,y},{x:x+5,y},{x:x+w-5,y:y+10},{x:x+w-5,y:y+18},{x:x+w,y:y+18},{x:x+w,y:bottom}];
    };
    if(panes.length){
      const ext=r.theme!=='cripta';
      for(const {cx,w} of panes){
        g.fillStyle(dark).fillPoints(stepped(cx,window-5,w+5,bottom+3),true)
          .fillStyle(p.edge,.92).fillPoints(stepped(cx,window-3,w+2,bottom+1),true)
          .fillStyle(ext?stoneMix(torch,p.shade,.59):dark).fillPoints(stepped(cx,window,w,bottom),true);
        if(ext){
          const sill=bottom-window;
          g.fillStyle(torch,.58).fillRect(cx-w+3,window+20,2*w-6,Math.max(1,sill-20))
            .fillStyle(stoneMix(torch,p.gleam,.35),.45).fillRect(cx-w+5,bottom-10,2*w-10,6);
          if(sill>=37){
            const horizon=bottom-17;
            g.fillStyle(stoneMix(p.shade,torch,.29),.72)
              .fillRect(cx+4,horizon,7,17)
              .fillRect(cx+5,horizon-6,5,6)
              .fillRect(cx+7,horizon-10,2,4)
              .fillRect(cx-w+4,horizon+6,w-5,11);
          }
          g.fillStyle(p.wall,.78).fillRect(cx-1,window+4,3,sill-4)
            .fillRect(cx-w+2,window+Math.floor(sill*.62),2*w-4,2);
        }else{
          g.fillStyle(torch,.40).fillRect(cx-2,window+10,4,bottom-window-12)
            .fillRect(cx-w+4,window+23,2*w-8,3);
        }
        g.fillStyle(p.shade,.9).fillRect(cx-w-4,bottom,w*2+8,5)
          .fillStyle(p.gleam,.40).fillRect(cx-w-3,bottom,w*2+6,1);
      }
    }
    for(const x of [left,right-12]){
      g.fillStyle(dark,.86).fillRect(x,top+8,12,base-top-8)
        .fillStyle(p.edge,.68).fillRect(x+2,top+14,4,base-top-14)
        .fillStyle(p.shade,.9).fillRect(x-2,top+8,16,6).fillRect(x-2,base-9,16,8);
      for(let y=base-16;y>top+12;y-=15)g.fillStyle(p.gleam,.31).fillRect(x+1,y,8,2);
    }
    for(let i=0;i<15;i++){
      const n=hash(b.seed%901,i),x=left+13+(n%Math.max(1,right-left-27)),y=base-8-(n>>>11)%Math.max(1,base-top-16);
      if(y>bottom+7||x<mid-spanForWear(right-left)||x>mid+spanForWear(right-left))
        g.fillStyle(i%2?p.shade:p.gleam,i%2?.48:.23).fillRect(x,y,2+n%6,1+n%2);
    }
    g.fillStyle(dark,.82).fillRect(left,base-5,right-left,5)
      .fillStyle(p.edge,.39).fillRect(left+7,base-6,right-left-14,1);
  }

  private mineBay(b:WallBay){
    const {g,p}=this,{base,x,r,top}=mineGeometry(b);
    const beam=stoneMix(p.face,p.edge,.60),dark=stoneMix(ink,p.shade,.28);
    // Stand the entire timber frame on the floor, with lamplight contained
    // inside it. Narrow and uneven tunnels only get the floor/wall trim.
    g.fillStyle(dark,.91).fillRect(x,top+8,r-x,base-top-8);
    for(let i=x+9,j=0;i<r-8;i+=11,j++){
      const n=hash(b.seed%977,j),yy=top+9+n%5;
      g.fillStyle(j%4?p.wall:p.face,.77).fillRect(i,yy,10,base-yy)
        .fillStyle(p.edge,.38).fillRect(i+2,yy+12,1,base-yy-16);
    }
    for(const side of [-1,1]){
      const a=side<0?x+4:r-4;
      g.fillStyle(dark).fillRect(a-5,top+3,10,base-top-3)
        .fillStyle(beam).fillRect(a-3,top+7,6,base-top-9)
        .fillStyle(p.gleam,.26).fillRect(a-2,top+10,1,base-top-16)
        .fillStyle(dark).fillRect(a-7,base-6,14,6)
        .fillStyle(p.edge,.69).fillRect(a-6,base-6,12,2);
      g.lineStyle(5,dark).lineBetween(a,top+34,a+side*-25,top+9)
        .lineStyle(2,beam).lineBetween(a,top+32,a+side*-24,top+8);
      for(const y of [top+11,base-11])g.fillStyle(p.gleam,.7).fillRect(a-1,y,2,2);
    }
    g.fillStyle(dark).fillRect(x-1,top,r-x+2,11).fillStyle(beam).fillRect(x,top+2,r-x,5);
    const mid=Math.round((x+r)/2),y=top+25;
    if(base-y>29)g.fillStyle(0xd38c53,.13).fillCircle(mid,y+4,20)
      .fillStyle(dark).fillRect(mid-5,y-7,10,16)
      .fillStyle(0xbb7448,.91).fillRect(mid-3,y-4,6,9)
      .fillStyle(0xe4b879,.86).fillRect(mid-1,y-2,2,7);
  }

  private bay(b:WallBay){
    const {g,p}=this,base=b.base*TILE,x=b.left*TILE+10,w=(b.right-b.left)*TILE-20;
    // In short corridors read as masonry or sediment; in taller cavities a
    // recessed arch, root or mineral seam creates an actual sense of depth.
    const h=Math.min((b.base-b.top)*TILE-5,70+b.seed%67),y=base-h,mid=x+w/2;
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
      const shape=[{x:x-5,y:base},{x:x+2,y:y+h*.62},{x:x+w*.16,y:y+h*.42},
        {x:x+w*.31,y:y+h*.42},{x:x+w*.42,y:y+h*.18},{x:x+w*.64,y:y+h*.10},
        {x:x+w*.75,y:y+h*.23},{x:x+w*.94,y:y+h*.47},{x:x+w+5,y:base}];
      g.fillStyle(p.edge,.47).fillPoints(shape,true);
      g.fillStyle(p.shade,.82).fillPoints(shape.map(pt=>({x:mid+(pt.x-mid)*.81,y:base+(pt.y-base)*.89})),true);
      g.fillStyle(p.face,.44).fillPoints([{x:x-4,y:base},{x:x+6,y:y+h*.62},
        {x:x+w*.31,y:y+h*.42},{x:x+w*.20,y:y+h*.69},{x:x+w*.23,y:base}],true);
      // More than one depth plane inside the recess; breaks and ledges
      // catch colour without outlining the whole cave like a UI panel.
      for(let j=0;j<14;j++){
        const n=hash(b.seed%1151,j),pX=x+w*(.16+(n%61)/100),pY=base-h*(.04+((n>>>9)%30)/100);
        g.fillStyle(j%3?p.face:p.gleam,j%3?.48:.29).fillRect(pX,pY,3+n%15,1+n%2);
      }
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
