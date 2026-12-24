import {assetURL} from '../core/assets';
import type Phaser from 'phaser';
import {TILE,type Region} from '../world/region';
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

export function loadLandscape(scene:Phaser.Scene,r:Region){
  const root='world/';
  for(const name of r.theme==='exterior'?['exterior']:[r.theme,'exterior']){
    const atlas='land-'+name;
    if(!scene.textures.exists(atlas))scene.load.atlas(atlas,assetURL(root+atlas+'.png'),assetURL(root+atlas+'.json'));
    for(const [role] of layers){
      if(name==='exterior'&&(!r.exterior||role!=='far'))continue;
      const key=atlas+'-'+role;
      if(!scene.textures.exists(key))scene.load.image(key,assetURL(root+key+'.png'));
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
export function alcoves(scene:Phaser.Scene,r:Region){
  const result:Part[]=[];
  for(let column=0;column*13<r.w;column++){
    const origin=column*13+2+(column*17+r.name.length)%5;
    let last=-10;
    for(let y=3;y<r.h-1;y++){
      if(y-last<4)continue;
      for(const shift of [0,-1,1,-2,2]){
        const x=origin+shift;
        if(x<2||x>=r.w-2||r.grid[y][x]!=='#'||biome(r,x)==='exterior')continue;
        const frame='relic-'+(column*7+y)%3,tex=scene.textures.getFrame('land-'+r.theme,frame);
        if(!tex)continue;
        const center=x*TILE+16,left=Math.round(center-tex.width/2);
        const tx=Math.floor(left/TILE),end=Math.floor((left+tex.width-1)/TILE);
        const top=y*TILE-tex.height+2,roof=Math.floor(top/TILE);
        if(roof<0||!/^#+$/.test(r.grid[y].slice(tx,end+1)))continue;
        if(r.gallery&&Math.abs(r.gallery.floor-y)<=1&&x>=r.gallery.lo-2&&x<=r.gallery.hi+2)continue;
        if([...(r.features??[]),...(r.events??[])].some(f=>Math.abs(f.x-center)<96&&Math.abs(f.y-y*TILE)<48))continue;
        let free=true;
        for(let i=roof;i<y;i++)if(!/^\.+$/.test(r.grid[i].slice(tx,end+1))){free=false;break}
        if(!free)continue;
        result.push({x:left,y:top,frame,depth:-9,theme:r.theme});
        last=y;break;
      }
    }
  }
  return result;
}

function scenery(scene:Phaser.Scene,r:Region){
  const parts=alcoves(scene,r);
  if(r.gallery){
    const {lo,hi,floor,annex}=r.gallery,theme=r.theme,y=floor*TILE;
    const center=Math.floor((lo+hi)/2)*TILE+16;
    for(let i=lo+5,j=0;i<hi-4;i+=4,j++){
      parts.push({x:i*TILE+16-64,y:y-192,depth:-6.9,theme,frame:'gallery-arch-'+j%2});
    }
    for(const x of annex?[center,annex]:[center])parts.push({x:x-152,y:y-176,depth:-6.8,theme,frame:'gallery'});
    for(const i of [0,1])parts.push({x:center-112+i*224-24,y:y-64,depth:-6.7,theme,frame:'gallery-relic-'+i});
  }
  for(let y=0;y<r.h;y++){
    let x=-1;
    while((x=r.grid[y].indexOf('=',x+1))!==-1){
      if(r.grid[y][x-1]==='='&&r.grid[y][x+1]==='=')continue;
      for(let j=y;j<r.h&&(j===y||r.grid[j][x]==='.');j++){
        parts.push({x:x*TILE,y:j*TILE,frame:'post',theme:biome(r,x),depth:-8});
      }
    }
  }
  for(const [name,x,y,side,theme] of r.decor){
    const frame='prop-'+name,tex=scene.textures.getFrame('land-'+theme,frame);
    if(!tex)continue;
    const floor=side==='floor';
    parts.push({x:Math.trunc(floor?x-tex.width/2:x),y:floor?y-tex.height:y,theme,frame,depth:-6,glow:colors[name]});
  }
  for(const [tx,ty] of r.torches){
    const theme=biome(r,tx);
    let top=ty;
    while(top>0&&!rock(r.grid,tx,top-1))top--;
    for(let j=top;j<=ty;j++)parts.push({theme,frame:'iron',x:tx*TILE+11,y:j*TILE,depth:-8});
    parts.push({theme,frame:'flame-0',x:tx*TILE+6,y:ty*TILE,depth:-5,lamp:tx,glow:0xff9646});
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

  constructor(private readonly scene:Phaser.Scene,private readonly r:Region){
    this.parts=scenery(scene,r);
    // The painted relics are already framing their own pockets. Do not
    // stack another arch or tableau on top of them.
    const authored=this.parts.flatMap(p=>{
      if(!p.frame.startsWith('relic-')&&p.frame!=='post')return [];
      const f=scene.textures.getFrame('land-'+p.theme,p.frame);
      return f?[{left:p.x,right:p.x+f.width,top:p.y,bottom:p.y+f.height}]:[];
    });
    this.terrainBackdrop=new TerrainBackdrop(scene,r,authored);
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
        for(const [role] of layers)t.getContext().drawImage(source(role),0,0,bg.width,bg.height);
        t.refresh();
      }
      for(const [role,speed] of layers){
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
    const key='land-'+theme;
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
    this.terrainBackdrop.draw(tx,ty);
    for(let y=ty;y<=ty+12;y++)for(let x=tx;x<=tx+20;x++){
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
      if(x<tx*TILE-310||x>tx*TILE+WIDTH+180||y<ty*TILE-200||y>ty*TILE+HEIGHT+180)continue;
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

  draw(left:number,top:number,time:number,px:number,py:number){
    const tx=Math.floor(left/TILE),ty=Math.floor(top/TILE);
    if(tx!==this.tileX||ty!==this.tileY)this.refresh(tx,ty);
    this.terrainBackdrop.atmosphere.draw(left,top,time);
    this.terrainBackdrop.ceiling.draw(left,top,time);
    this.terrainBackdrop.floorDetails.draw(left,top);
    this.terrainBackdrop.living.draw(left,top,time,px,py);
    const exterior=this.r.exterior;
    const seen=!!exterior&&left<exterior[1]*TILE&&left+WIDTH>exterior[0]*TILE;
    const fraction=Math.max(0,Math.min(1,top/Math.max(1,this.r.h*TILE-HEIGHT)));
    for(const {a,b,speed,w,h,name} of this.skies){
      const x=left-((Math.floor(left*(prefs.reduceMotion?speed*.40:speed))%w+w)%w);
      const y=top-Math.floor((h-HEIGHT)*fraction);
      const visible=name!=='exterior'||seen;
      a.setVisible(visible).setPosition(x,y);
      b.setVisible(visible&&x+w<left+WIDTH+1).setPosition(x+w,y);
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
