import {kingArmorKey,tintKingArmor} from './king-armor';
import {KingRestCel} from './king-rest-cel';
import type Phaser from 'phaser';
import type {Director} from '../bosses/director';
import type {Pose} from '../animations/poses';
import {bossCastRelease,bossKeyDrawing,BOSS_FPS} from '../animations/boss-frames';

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
  private fps=BOSS_FPS;
  private pose?:Pose;
  private face=1;
  private visible=false;
  private edge=0;
  private release=false;
  private prone=false;
  private theatre=-1;
  private sockets?:Record<BossSocket,XY>;
  private readonly rest:KingRestCel;
  constructor(private readonly textures:Phaser.Textures.TextureManager){this.rest=new KingRestCel(textures)}
  destroy(){this.rest.destroy();if(this.canvas&&this.textures.exists(key))this.textures.remove(key)}
  frame(b:Director,source:Pose,reduced:boolean,retainBody=false,finalPose?:{study:number;reach:number;recoil:number}){
    const kind=b.e.spec.sheet;
    if(kind!=='dragon'&&kind!=='king')return;
    const prone=retainBody&&kind==='king'&&b.e.dead;
    if(prone&&(b.e.age>=(reduced?.34:.61)||finalPose)){
      const down=this.rest.frame(b.e.face,reduced,finalPose);
      if(down)return down;
    }
    const fps=reduced?BOSS_FPS:2*BOSS_FPS;
    const tick=Math.floor((b.time+1e-8)*fps);
    const cast=bossCastRelease(kind,b.action,b.motion);
    const exactCast=!!cast&&!!b.motion&&b.time-b.motion.start<.115;
    const study=Math.round(24*(finalPose?.study??0))/24,reach=Math.round(24*(finalPose?.reach??0))/24;
    const recoil=Math.round(24*(finalPose?.recoil??0))/24,theatre=finalPose?study*625+reach*25+recoil:-1;
    if(this.theatre===theatre&&this.input===b&&fps===this.fps&&tick===this.tick&&this.release===exactCast&&this.prone===prone&&this.pose)return {pose:this.pose,face:this.face,visible:this.visible,edge:this.edge,release:this.release,sockets:this.sockets!};
    const textures=this.textures;
    const e=b.e;
    const drawing=bossKeyDrawing({kind,time:b.time,age:e.age,vx:e.vx,vy:e.vy,ground:e.ground,dead:e.dead,
      action:b.action,motion:b.motion,tele:b.tele,tell:b.tell,swing:b.swing,recoverUntil:b.recoverUntil,
      phaseChange:b.phaseChange,script:!!b.script,flash:e.flash,reduced},tick,fps);
    const release=exactCast?cast:undefined;
    if(prone){
      // The base death sheet dissolves into transparent pixels. Use the
      // solid armor as the source for this particular physical fall.
      const shell=e.age<.15?b.phase():1;
      source={...source,index:0,sheet:'motion/king_'+shell+'_hurt'};
    }else if(release)source={...source,index:release.index,sheet:'motion/'+kind+'_'+b.phase()+'_'+release.role};
    // Windup/attack atlas cells already have a baked stretch. Start from the
    // undeformed key and apply only the authored, bounded pose once.
    else if(/_(windup|attack|attack_alt)$/.test(source.sheet))source={...source,index:0};
    if(!textures.exists(source.sheet))return;
    const redesigned=kind==='king'&&textures.exists(kingArmorKey);
    const f=redesigned?textures.getFrame(kingArmorKey):textures.getFrame(source.sheet,source.index),h=bossArt[kind].height;
    if(!f||f.cutWidth!==CELL||f.cutHeight!==h)return;
    const tex=this.canvas??=textures.createCanvas(key,CELL+2*PAD,144+2*PAD)??undefined;
    if(!tex)return;
    const ctx=tex.context,{pose:deltas,tilt}=drawing;
    // Head and shoulder stir first. Much later only elbow and free hand
    // push off the slab, extend, and give under the release.
    const deformation=finalPose&&prone?{
      crown:[-12*study,2*study],elbow:[-11*reach,-10*reach+5*recoil],
      claw:[-28*reach+13*recoil,-24*reach+15*recoil],
      cape:[-3*study,2*study],capeTip:[-3*study,4*study]
    } as typeof deltas:release?.pose??deltas;
    const cellKey=redesigned?kingArmorKey+':'+b.phase():source.sheet+':'+source.index;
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
      if(redesigned)tintKingArmor(pixels,b.phase());
      if(this.sourceCells.size>=52)this.sourceCells.delete(this.sourceCells.keys().next().value!);
      this.sourceCells.set(cellKey,pixels);
    }
    let mesh=bossMesh(kind,deformation,tilt);
    if(prone){
      const time=Math.min(1,Math.max(0,e.age/(reduced?.38:.70)));
      const fall=time*time*(3-2*time),yaw=1.34*fall,cos=Math.cos(yaw),sin=Math.sin(yaw);
      // The body goes over onto its side and the mantle settles down on
      // the stone. No rigid rotation is applied to any live guardian cel.
      mesh={...mesh,posed:mesh.posed.map(([x,y],i):XY=>{
        const u=x-70,v=y-91,[sx,sy]=mesh.grid.points[i];
        // Bend the arm over its grounded elbow in the prone plane. Limb
        // weighting vanishes at the torso, keeping the chest and feet still.
        const arm=Math.max(0,1-Math.hypot((sx-112)/42,(sy-76)/32));
        const rise=(reach-.50*recoil)*arm*fall;
        return [70+u*cos-v*sin+9*rise,91+(u*sin+v*cos)*(1-.17*fall)-15*rise];

      })};
    }
    const buffer=this.buffer??=ctx.createImageData(tex.width,tex.height);
    const last=paintBossPixels(pixels,CELL,h,buffer.data,tex.width,PAD,mesh);
    const oy=PAD+source.anchor[1]*h,ox=PAD+source.anchor[0]*CELL,sy=source.scaleY??source.scale;
    this.edge=(last+1-oy)*sy;
    this.release=!!release;
    this.sockets=Object.fromEntries((Object.keys(bossSockets) as BossSocket[])
      .map(name=>[name,localSocket(kind,mesh,name)])) as Record<BossSocket,XY>;
    ctx.putImageData(buffer,0,0);
    tex.refresh();
    this.input=b;this.tick=tick;this.fps=fps;this.face=e.face;
    this.prone=prone;this.theatre=theatre;
    this.visible=prone||!e.dead||e.age<=1.8;
    this.pose={...source,sheet:key,index:0,anchor:[(PAD+source.anchor[0]*CELL)/tex.width,(PAD+source.anchor[1]*h)/tex.height]};
    return {pose:this.pose,face:this.face,visible:this.visible,edge:this.edge,release:this.release,sockets:this.sockets!};
  }
}
