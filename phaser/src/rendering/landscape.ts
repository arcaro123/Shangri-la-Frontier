import {biomeVistas,vistaPiers} from './biome-vistas';
import {sceneryOverlaps} from './scenery-spacing';
import {mountedRelic} from './wall-surface';
import {fieldReservations,sceneryBox,ScenerySpacing,SMALL_GAP,type SceneryFootprint} from './scenery-spacing';
import type {BiomeHazard} from '../world/biome-hazards';
import {assetURL} from '../core/assets';
import type Phaser from 'phaser';
import {TILE,type Point,type Region} from '../world/region';
import {prefs} from '../ui/preferences';
import {fieldLight} from './field-lighting';
import {TerrainBackdrop} from './terrain-backdrop';

type Image=Phaser.GameObjects.Image;
type Part={x:number;y:number;frame:string;depth:number;theme:string;lamp?:number;glow?:number};
const colors:Record<string,number>={
  crystal_big:0x6ee6ff,crystal:0x6ee6ff,crystal_c:0x6ee6ff,lamp:0xffd26e,
  glowworms:0x96ffbe,mushroom_s:0x968cff,bigshroom:0x5a96ff,
  icespike:0xaae6ff,icespike_c:0xaae6ff,ore:0xffaa46,lantern:0xffbe5a
};
const layers=[['far',.055],['mid',.21],['near',.46]] as const;
const WIDTH=640,HEIGHT=360;
const authoredSkies=new Set(['coves','mines','panta','gel','cristall','tron','fortalesa','cripta']);
/** Distant paintings already contain multiple compositional bands.
 * Keep the existing near silhouette, but not the old repeated mid-plane. */
const skyLayers=(theme:string)=>authoredSkies.has(theme)?layers.filter(([role])=>role!=='mid'):layers;

export function loadLandscape(scene:Phaser.Scene,r:Region){
  const root='world/';
  for(const name of r.theme==='exterior'?['exterior']:[r.theme,'exterior']){
    const atlas='land-'+name;
    if(!scene.textures.exists(atlas))scene.load.atlas(atlas,assetURL(root+atlas+'.png'),assetURL(root+atlas+'.json'));
    for(const [role] of skyLayers(name)){
      if(name==='exterior'&&(!r.exterior||role!=='far'))continue;
      const key=atlas+'-'+role;
      if(!scene.textures.exists(key))scene.load.image(key,assetURL(authoredSkies.has(name)&&role==='far'?'scene-art/'+name+'-distance.webp':root+key+'.png'));
    }
  }
}

function rock(rows:string[],x:number,y:number){return (rows[y]?.[x]??'#')==='#'}

// Each corner belongs to four tiles. Two concentric squares around that
// corner select the native transition between exposed and deep rock.
function corner(rows:string[],x:number,y:number){
  for(let n=1;n<=2;n++){
    for(let j=y-n;j<y+n;j++)for(let i=x-n;i<x+n;i++)if(!rock(rows,i,j))return n-1;
  }
  return 2;
}

export function landscapeFrame(rows:string[],x:number,y:number){
  const v=((Math.imul(x,73856093)^Math.imul(y,19349663))>>>3)&3;
  const kind=rows[y]?.[x]??'#';
  const adjacent=+rock(rows,x,y-1)+2*(+rock(rows,x-1,y))+4*(+rock(rows,x+1,y))+8*(+rock(rows,x,y+1));
  if(kind!=='#')return 'air-'+kind+'-'+adjacent+'-'+v;
  const code=''+corner(rows,x,y)+corner(rows,x+1,y)+corner(rows,x,y+1)+corner(rows,x+1,y+1);
  return 'rock-'+code+'-'+(15-adjacent)+'-'+v;
}

function biome(r:Region,x:number){
  return r.exterior&&x>=r.exterior[0]&&x<r.exterior[1]?'exterior':r.theme;
}

// Native world_art._alcoves. The whole base must stand on rock, and the
// complete sprite footprint must fit in the air above it.
export function alcoves(scene:Phaser.Scene,r:Region,spacing?:ScenerySpacing){
  const result:Part[]=[];
  const vistas=r.theme==='fortalesa'?biomeVistas(r):[];
  const piers=vistas.flatMap(vistaPiers);
  function fit(frame:string,center:number,y:number){
    const tex=scene.textures.getFrame('land-'+r.theme,frame);
    if(!tex)return false;
    const left=Math.round(center-tex.width/2);
    const top=y*TILE-tex.height+2,roof=Math.floor(top/TILE);
    const tx=Math.floor(left/TILE),end=Math.floor((left+tex.width-1)/TILE);
    if(tx<1||end>=r.w-1||roof<0||!/^#+$/.test(r.grid[y].slice(tx,end+1)))return false;
    if(r.exterior&&tx<r.exterior[1]&&end>=r.exterior[0])return false;
    if(r.gallery&&Math.abs(r.gallery.floor-y)<=1&&tx<=r.gallery.hi+2&&end>=r.gallery.lo-2)return false;
    if([...(r.features??[]),...(r.events??[])].some(f=>Math.abs(f.x-center)<96&&Math.abs(f.y-y*TILE)<48))return false;
    for(let i=roof;i<y;i++)if(!/^\.+$/.test(r.grid[i].slice(tx,end+1)))return false;
    const box={left,right:left+tex.width,top,bottom:top+tex.height};
    if(piers.some(p=>sceneryOverlaps(p,box,4))||spacing&&!spacing.addAccent(box,1.8))return false;
    result.push({x:left,y:top,frame,depth:-9,theme:r.theme});
    return true;
  }
  // Compose one window or relief in a bay before scattering optional pieces.
  // Align it to the centre between piers, not to an arbitrary nearby tile.
  if(spacing)for(const v of vistas){
    const bearings=vistaPiers(v);
    for(const j of [2,0,1]){
      const x=(bearings[j].right+bearings[j+1].left)/2;
      if(fit('relic-0',x,v.y/TILE)||fit('relic-1',x,v.y/TILE)||fit('relic-2',x,v.y/TILE))break;
    }
  }
  for(let column=0;column*13<r.w;column++){
    const origin=column*13+2+(column*17+r.name.length)%5;
    let last=-10;
    for(let y=3;y<r.h-1;y++){
      if(y-last<4)continue;
      for(const shift of spacing?[0,-1,1,-2,2,-3,3,-4,4]:[0,-1,1,-2,2]){
        const x=origin+shift;
        if(x<2||x>=r.w-2||r.grid[y][x]!=='#')continue;
        const frame='relic-'+(column*7+y)%3;
        if((piers.length?[0,-8,8,-16,16,-24,24]:[0]).some(nudge=>fit(frame,x*TILE+16+nudge,y))){
          last=y;break;
        }
      }
    }
  }
  return result;
}

/** Don't paint the upper half of a post when the lower half hits a
 * reservation. It either reaches bedrock or is a plain one-way ledge. */
export function platformPostFloor(grid:readonly string[],x:number,y:number){
  for(let row=y+1;row<Math.min(grid.length,y+11);row++){
    const c=grid[row]?.[x];
    if(c==='#')return row;
    if(c!=='.')return;
  }
}

/** Real gallery footprint and separate ownership for its three art sizes.
 * Keep the focal tableaux first and only add arches where they don't share
 * the same rear-wall recess. The reward chests keep their original positions. */
export function planGallery(r:Region,getFrame:(frame:string)=>{width:number;height:number}|undefined,parts:Part[]=[],reservations:readonly SceneryFootprint[]=[]){
  if(!r.gallery)return parts;
  const {lo,hi,floor,annex}=r.gallery,theme=r.theme,y=floor*TILE;
  const center=Math.floor((lo+hi)/2)*TILE+16;
  const occupied=new ScenerySpacing(reservations);
  const fit=(frame:string,x:number,depth:number,shift=0)=>{
    const tex=getFrame(frame);if(!tex)return;
    const left=Math.round(x-tex.width/2),top=y-tex.height+shift;
    const a=Math.floor(left/TILE),b=Math.ceil((left+tex.width)/TILE);
    if(a<0||b>r.w||!/^#+$/.test(r.grid[floor].slice(a,b)))return;
    for(let row=Math.floor(top/TILE);row<floor;row++)
      if(!/^\.+$/.test(r.grid[row]?.slice(a,b)??''))return;
    if(!occupied.addAccent({left,right:left+tex.width,top,bottom:y},1.6,10))return;
    parts.push({x:left,y:top,depth,theme,frame});
  };
  // Art's darkest contact band extends just inside the real floor where
  // the terrain covers it; the frame art itself keeps its native scale.
  fit('gallery',center,-8.7,10);
  if(annex!==undefined)fit('gallery',annex,-8.7,10);
  for(const i of [0,1])fit('gallery-relic-'+i,center+(-1+i*2)*195,-8.6);
  for(const [i,col] of [lo+3,hi-3].entries())fit('gallery-arch-'+i,col*TILE+16,-8.8);
  return parts;
}

export function scenery(scene:Phaser.Scene,r:Region,parts:Part[],spacing:ScenerySpacing,lift:readonly SceneryFootprint[]=[]){
  planGallery(r,frame=>scene.textures.getFrame('land-'+r.theme,frame),parts,lift);
  for(let y=0;y<r.h;y++){
    let x=-1;
    while((x=r.grid[y].indexOf('=',x+1))!==-1){
      if(r.grid[y][x-1]==='='&&r.grid[y][x+1]==='=')continue;
      const col=x*TILE+16,end=platformPostFloor(r.grid,x,y);
      if(end===undefined||!spacing.try({left:col-8,right:col+8,top:y*TILE,bottom:end*TILE},SMALL_GAP))continue;
      for(let j=y;j<end;j++)parts.push({x:x*TILE,y:j*TILE,frame:'post',theme:biome(r,x),depth:-8});
    }
  }
  // Keep the flame and the full length of its chain together. If a
  // floor-to-ceiling reservation is busy, find a nearby clear ceiling.
  for(const [tx,ty] of r.torches){
    for(const dx of [0,-1,1,-2,2]){
      const col=tx+dx;
      if(r.grid[ty]?.[col]!=='.'||r.grid[ty-1]?.[col]!=='.')continue;
      const theme=biome(r,col);let top=ty;
      while(top>0&&!rock(r.grid,col,top-1)&&ty-top<10)top--;
      if(top<=0||!rock(r.grid,col,top-1))continue;
      const x=col*TILE+16;
      if(!spacing.try({left:x-9,right:x+9,top:top*TILE,bottom:ty*TILE+29}))continue;
      for(let j=top;j<=ty;j++)parts.push({theme,frame:'iron',x:col*TILE+11,y:j*TILE,depth:-8});
      parts.push({theme,frame:'flame-0',x:col*TILE+6,y:ty*TILE,depth:-5,lamp:col,glow:0xff9646});
      break;
    }
  }
  for(const [name,x,y,side,theme] of r.decor){
    const frame='prop-'+name,tex=scene.textures.getFrame('land-'+theme,frame);
    if(!tex)continue;
    const floor=side==='floor',l=Math.trunc(floor?x-tex.width/2:x),t=floor?y-tex.height:y;
    // Allow animated ivy/chains to sway without entering the neighbour.
    const sway=name==='chain'||name==='banner'?10:2;
    if(!spacing.addAccent({left:l-sway,right:l+tex.width+sway,top:t,bottom:t+tex.height+sway},name==='chain'||name==='banner'?1.1:.7,SMALL_GAP))continue;
    parts.push({x:l,y:t,theme,frame,depth:-6,glow:colors[name]});
  }
  return parts;
}

/** Fixed-size viewport. Recycle a small set of images every time the
 * camera crosses a tile, leaving the collision grid and camera untouched. */
export class Landscape{
  private readonly parts:Part[];
  private readonly terrainBackdrop:TerrainBackdrop;
  private readonly slots:Image[]=[];
  private readonly fires:{part:Part;image:Image;glow?:Image}[]=[];
  private readonly skies:{name:string;speed:number;a:Image;b:Image;w:number;h:number}[]=[];
  private readonly lights:Image[]=[];
  private lit=0;
  private used=0;
  private tileX=NaN;
  private tileY=NaN;
  private cols=20;
  private rows=12;

  constructor(private readonly scene:Phaser.Scene,private readonly r:Region,private readonly hazards:readonly BiomeHazard[]=[],hoist:readonly Point[]=[]){
    const lift=hoist.map(([x,y])=>sceneryBox(x,y,36,83));
    const spacing=new ScenerySpacing([...fieldReservations(r,hazards),...lift]);
    this.parts=alcoves(scene,r,spacing);
    // The painted relics are already framing their own pockets. Do not
    // stack another arch or tableau on top of them.
    const authored=this.parts.flatMap(p=>{
      if(!p.frame.startsWith('relic-')&&p.frame!=='post')return [];
      const f=scene.textures.getFrame('land-'+p.theme,p.frame);
      return f?[{left:p.x,right:p.x+f.width,top:p.y,bottom:p.y+f.height}]:[];
    });
    this.terrainBackdrop=new TerrainBackdrop(scene,r,authored,spacing);
    scenery(scene,r,this.parts,spacing,lift);
    // Let an exterior opening reveal sky in its own world-space footprint.
    // Previously the whole screen swapped sky when the camera crossed it.
    const aperture=r.exterior&&scene.make.graphics({x:0,y:0},false);
    if(aperture&&r.exterior){
      const [left,right]=r.exterior;
      aperture.fillStyle(0xffffff).fillRect(left*TILE,0,(right-left)*TILE,r.h*TILE);
    }
    const skyMask=aperture?aperture.createGeometryMask():undefined;
    if(skyMask)this.scene.events.once('destroy',()=>{skyMask.destroy();if(aperture)aperture.destroy()});
    for(const name of r.exterior?[r.theme,'exterior']:[r.theme]){
      // A software renderer is fill-rate limited. Composite the original
      // layers once, keeping the complete art and one parallax speed.
      const light=scene.game.canvas.width===WIDTH;
      const flat='sky-'+name;
      if(light&&name!=='exterior'){
        const source=(role:string)=>scene.textures.get('land-'+name+'-'+role).getSourceImage() as HTMLImageElement;
        const bg=source('far'),t=scene.textures.createCanvas(flat,bg.width,bg.height)!;
        for(const [role] of skyLayers(name))t.getContext().drawImage(source(role),0,0,bg.width,bg.height);
        t.refresh();
      }
      for(const [role,speed] of skyLayers(name)){
        if((name==='exterior'||light)&&role!=='far')continue;
        const key=light&&name!=='exterior'?flat:'land-'+name+'-'+role;
        const sky=()=>{
          const layer=scene.add.image(0,0,key).setOrigin(0).setDepth(name==='exterior'?-11:-12);
          if(name==='exterior'&&skyMask)layer.setMask(skyMask);
          return layer;
        };
        const a=sky();
        this.skies.push({name,speed:name==='exterior'?.12:speed,a,b:sky(),w:a.width,h:a.height});
      }
    }
  }

  private paint(theme:string,frame:string,x:number,y:number,depth:number){
    const mount=frame.startsWith('relic-')?mountedRelic(this.scene,theme,frame,x,y):undefined;
    const key=mount??'land-'+theme;
    if(mount)frame='__BASE';
    let item=this.slots[this.used];
    if(!item){
      item=this.scene.add.image(x,y,key,frame).setOrigin(0);
      this.slots.push(item);
    }else{
      if(item.texture.key!==key)item.setTexture(key,frame);
      else if(item.frame.name!==frame)item.setFrame(frame);
      item.setPosition(x,y).setVisible(true);
      if(item.rotation)item.setRotation(0);
    }
    if(item.isCropped)item.setCrop();
    if(item.depth!==depth)item.setDepth(depth);
    this.used++;
    return item;
  }

  private refresh(tx:number,ty:number){
    this.tileX=tx;this.tileY=ty;this.used=this.lit=0;this.fires.length=0;
    const {r}=this;
    this.terrainBackdrop.draw(tx,ty,this.cols,this.rows);
    for(let y=ty;y<=ty+this.rows;y++)for(let x=tx;x<=tx+this.cols;x++){
      const tile=r.grid[y]?.[x]??'#',theme=biome(r,x);
      // The baked air tiles contain the old fixed wall image. Leave the new
      // room layer visible and keep only the actual platform/spike art.
      if(tile==='.')continue;
      if(tile==='S'){
        this.paint('exterior',landscapeFrame(r.grid,x,y),x*TILE,y*TILE,-7);
        continue;
      }
      const art=this.paint(theme,landscapeFrame(r.grid,x,y),x*TILE,y*TILE,-7);
      if(tile==='=')art.setCrop(0,0,TILE,12);
    }
    for(const p of this.parts){
      const {x,y}=p;
      if(x<tx*TILE-310||x>(tx+this.cols)*TILE+180||y<ty*TILE-200||y>(ty+this.rows)*TILE+180)continue;
      const image=this.paint(p.theme,p.frame,x,y,p.depth);
      if(!p.glow&&!['prop-chain','prop-banner'].includes(p.frame))continue;
      let glow:Image|undefined;
      if(p.glow){
        const radius=p.lamp!==undefined?66:34,i=this.lit++;
        glow=this.lights[i]??=fieldLight(this.scene,-4);
        glow.setPosition(x+image.width/2,y+(p.lamp!==undefined?8:image.height/2))
          .setDisplaySize(2*radius,2*radius).setTint(p.glow).setVisible(true);
      }
      this.fires.push({image,glow,part:p});
    }
    for(let i=this.used;i<this.slots.length;i++)this.slots[i].setVisible(false);
    for(let i=this.lit;i<this.lights.length;i++)this.lights[i].setVisible(false);
  }

  draw(left:number,top:number,time:number,px:number,py:number,width=WIDTH,height=HEIGHT){
    const tx=Math.floor(left/TILE),ty=Math.floor(top/TILE);
    const cols=Math.ceil(width/TILE),rows=Math.ceil(height/TILE)+1;
    if(tx!==this.tileX||ty!==this.tileY||cols!==this.cols||rows!==this.rows){
      this.cols=cols;this.rows=rows;this.refresh(tx,ty);
    }
    this.terrainBackdrop.atmosphere.draw(left,top,time,px,py);
    if(this.r.theme==='mines')this.terrainBackdrop.drawCartLight(this.hazards,left,top);
    this.terrainBackdrop.ceiling.draw(left,top,time);
    this.terrainBackdrop.floorDetails.draw(left,top);
    this.terrainBackdrop.living.draw(left,top,time,px,py);
    const exterior=this.r.exterior;
    const seen=!!exterior&&left<exterior[1]*TILE&&left+width>exterior[0]*TILE;
    const fraction=Math.max(0,Math.min(1,top/Math.max(1,this.r.h*TILE-HEIGHT)));
    for(const {a,b,speed,w,h,name} of this.skies){
      const scale=Math.max(1,width/w,height/h),period=w*scale;
      const x=left-((Math.floor(left*(prefs.reduceMotion?speed*.40:speed))%period+period)%period);
      const y=top-Math.floor((h*scale-height)*fraction);
      a.setScale(scale);b.setScale(scale);
      const visible=name!=='exterior'||seen;
      a.setVisible(visible).setPosition(x,y);
      b.setVisible(visible&&x+period<left+width+1).setPosition(x+period,y);
    }
    for(const {image,glow,part} of this.fires){
      if(part.lamp!==undefined){
        const frame='flame-'+(Math.floor(time*8+part.lamp)%4);
        if(image.frame.name!==frame)image.setFrame(frame);
        glow?.setAlpha(prefs.reduceMotion?.20:.20+.025*Math.sin(time*8+part.x)+.01*Math.sin(time*17-part.x));
      }else{
        const amp=part.frame==='prop-lantern'?5:part.frame==='prop-chain'?2.5:part.frame==='prop-banner'?3:0;
        if(amp)image.setAngle(prefs.reduceMotion?0:amp*Math.sin(time*1.3+part.x*.013));
        glow?.setAlpha(prefs.reduceMotion?.20:.20+.025*Math.sin(time*2+part.x));
      }
    }
  }
}
