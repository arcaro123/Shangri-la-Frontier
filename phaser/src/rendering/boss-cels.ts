import type Phaser from 'phaser';
import type {Director} from '../bosses/director';
import type {Pose} from '../animations/poses';
import {bossCastRelease,bossKeyDrawing,bossTick} from '../animations/boss-frames';

import {bossArt,bossSockets,bossMesh,localSocket,type XY,type BossSocket} from '../animations/boss-rig';
import {paintBossPixels} from './boss-pixels';
export {jointWarp} from '../animations/boss-rig';

const PAD=64,CELL=144;
const key='vortex-boss-8fps-cel';
export class BossCels{
  private buffer?:ImageData;
  private sourceCtx?:CanvasRenderingContext2D;
  private readonly sourceCells=new Map<string,Uint8ClampedArray>();
  private canvas?:Phaser.Textures.CanvasTexture;
  private input?:Director;
  private tick=-1;
  private pose?:Pose;
  private face=1;
  private visible=false;
  private edge=0;
  private release=false;
  private footprint:XY[]=[];
  private readonly columns=new Int16Array(CELL+2*PAD);
  private sockets?:Record<BossSocket,XY>;
  constructor(private readonly textures:Phaser.Textures.TextureManager){}
  destroy(){if(this.canvas&&this.textures.exists(key))this.textures.remove(key)}
  frame(b:Director,source:Pose,reduced:boolean){
    const kind=b.e.spec.sheet;
    if(kind!=='dragon'&&kind!=='king')return;
    const tick=bossTick(b.time);
    if(this.input===b&&tick===this.tick&&this.pose)return {pose:this.pose,face:this.face,visible:this.visible,edge:this.edge,release:this.release,footprint:this.footprint,sockets:this.sockets!};
    const textures=this.textures;
    const e=b.e;
    const drawing=bossKeyDrawing({kind,time:b.time,age:e.age,vx:e.vx,vy:e.vy,ground:e.ground,dead:e.dead,
      action:b.action,motion:b.motion,tele:b.tele,tell:b.tell,swing:b.swing,recoverUntil:b.recoverUntil,
      phaseChange:b.phaseChange,script:!!b.script,flash:e.flash,reduced},tick);
    const release=drawing.id.endsWith(':release')?bossCastRelease(kind,b.action,b.motion):undefined;
    if(release)source={...source,index:release.index,sheet:'motion/'+kind+'_'+b.phase()+'_'+release.role};
    // Windup/attack atlas cells already have a baked stretch. Start from the
    // undeformed key and apply only the authored, bounded pose once.
    else if(/_(windup|attack|attack_alt)$/.test(source.sheet))source={...source,index:0};
    if(!textures.exists(source.sheet))return;
    const f=textures.getFrame(source.sheet,source.index),h=bossArt[kind].height;
    if(!f||f.cutWidth!==CELL||f.cutHeight!==h)return;
    const tex=this.canvas??=textures.createCanvas(key,CELL+2*PAD,144+2*PAD)??undefined;
    if(!tex)return;
    const ctx=tex.context,{pose:deltas,tilt}=drawing;
    const deformation=release?.pose??deltas;
    const cellKey=source.sheet+':'+source.index;
    let pixels=this.sourceCells.get(cellKey);
    if(!pixels){
      if(!this.sourceCtx){
        const c=document.createElement('canvas');
        c.width=CELL;c.height=144;
        this.sourceCtx=c.getContext('2d',{willReadFrequently:true})??undefined;
      }
      const c=this.sourceCtx;
      if(!c)return;
      c.clearRect(0,0,CELL,h);
      c.drawImage(f.source.image as CanvasImageSource,f.cutX,f.cutY,CELL,h,0,0,CELL,h);
      pixels=c.getImageData(0,0,CELL,h).data;
      if(this.sourceCells.size>=52)this.sourceCells.delete(this.sourceCells.keys().next().value!);
      this.sourceCells.set(cellKey,pixels);
    }
    const mesh=bossMesh(kind,deformation,tilt);
    const buffer=this.buffer??=ctx.createImageData(tex.width,tex.height);
    const last=paintBossPixels(pixels,CELL,h,buffer.data,tex.width,PAD,mesh,this.columns);
    const oy=PAD+source.anchor[1]*h,ox=PAD+source.anchor[0]*CELL,sy=source.scaleY??source.scale;
    this.edge=(last+1-oy)*sy;
    this.footprint=[];
    for(const [x,y] of this.columns.entries())if(y>=0)this.footprint.push([(x+.5-ox)*source.scale,(y+1-oy)*sy]);
    this.release=!!release;
    this.sockets=Object.fromEntries((Object.keys(bossSockets) as BossSocket[])
      .map(name=>[name,localSocket(kind,mesh,name)])) as Record<BossSocket,XY>;
    ctx.putImageData(buffer,0,0);
    tex.refresh();
    this.input=b;this.tick=tick;this.face=e.face;
    this.visible=!e.dead||e.age<=1.8;
    this.pose={...source,sheet:key,index:0,anchor:[(PAD+source.anchor[0]*CELL)/tex.width,(PAD+source.anchor[1]*h)/tex.height]};
    return {pose:this.pose,face:this.face,visible:this.visible,edge:this.edge,release:this.release,footprint:this.footprint,sockets:this.sockets!};
  }
}
