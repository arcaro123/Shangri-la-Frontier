import type Phaser from 'phaser';
import type {Pose} from '../animations/poses';
import {restArtSize,restMesh,restSocket,kingRestAnatomy as anatomy,type RestGesture} from '../animations/king-rest';
import type {BossSocket,XY} from '../animations/boss-rig';
import {paintBossPixels} from './boss-pixels';
import restURL from './art/king-rest.png?url';

const sourceKey='king-rest-art', key='king-rest-pose';
const pad=24, [w,h]=restArtSize;
const origin:XY=[87,63], scale=1.14;
const resting={study:0,reach:0,recoil:0};

export function preloadKingRest(scene:Phaser.Scene){
  scene.load.image(sourceKey,restURL);
}

export class KingRestCel{
  private canvas?:Phaser.Textures.CanvasTexture;
  private source?:Uint8ClampedArray;
  private target?:ImageData;
  private last='';
  private result?:{pose:Pose;edge:number;sockets:Record<BossSocket,XY>};

  constructor(private readonly textures:Phaser.Textures.TextureManager){}
  destroy(){if(this.canvas&&this.textures.exists(key))this.textures.remove(key)}
  frame(face:number,reduced:boolean,gesture:RestGesture=resting){
    if(!this.textures.exists(sourceKey))return;
    const quant=(n:number)=>Math.round(n*20)/20;
    const g={study:quant(gesture.study),reach:quant(gesture.reach),recoil:quant(gesture.recoil)};
    const id=[g.study,g.reach,g.recoil,+reduced].join(':');
    if(this.last===id&&this.result)return {...this.result,face,visible:true,release:false};
    if(!this.source){
      const c=document.createElement('canvas');
      c.width=w;c.height=h;
      const ctx=c.getContext('2d',{willReadFrequently:true})!;
      ctx.imageSmoothingEnabled=false;
      ctx.drawImage(this.textures.get(sourceKey).getSourceImage() as CanvasImageSource,0,0,w,h);
      this.source=ctx.getImageData(0,0,w,h).data;
    }
    const tex=this.canvas??=this.textures.createCanvas(key,w+pad*2,h+pad*2)??undefined;
    if(!tex)return;
    const target=this.target??=tex.context.createImageData(tex.width,tex.height),mesh=restMesh(anatomy,g,reduced);
    const last=paintBossPixels(this.source,w,h,target.data,tex.width,pad,mesh);
    const at=(p:XY):XY=>{const [x,y]=restSocket(mesh,p);return [(x-origin[0])*scale,(y-origin[1])*scale]};
    const hand=at(anatomy.hand),head=at(anatomy.head),elbow=at(anatomy.elbow);
    this.result={pose:{sheet:key,index:0,scale,anchor:[(pad+origin[0])/tex.width,(pad+origin[1])/tex.height]},
      edge:(last+1-pad-origin[1])*scale,sockets:{mouth:head,hand,paw:elbow,farPaw:elbow}};
    tex.context.putImageData(target,0,0);tex.refresh();
    this.last=id;
    return {...this.result,face,visible:true,release:false};
  }
}
