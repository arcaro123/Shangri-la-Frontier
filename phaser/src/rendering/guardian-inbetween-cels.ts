import type {GuardianArticulation} from '../animations/guardian-articulation';
import Phaser from 'phaser';
import {guardianBetweenMesh,guardianRegistration,type GuardianAirPose} from '../animations/guardian-inbetweens';
import type {Pose} from '../animations/poses';
import type {GuardFamily} from '../animations/guardian-performance';
import type {XY} from '../animations/boss-rig';
import {paintBossPixels} from './boss-pixels';

const CELL=128,PAD=12,SIDE=CELL+PAD*2;
const key='vortex-guardian-inbetween';
type Cel={pose:Pose;edge:number;nativeEdge:number};
export class GuardianInbetweenCels{
  private canvas?:Phaser.Textures.CanvasTexture;
  private sourceCtx?:CanvasRenderingContext2D;
  private buffer?:ImageData;
  private readonly art=new Map<string,Uint8ClampedArray>();
  private readonly registered=new Map<string,XY[]>();
  private previous?:Cel;
  private previousId='';
  constructor(private readonly textures:Phaser.Textures.TextureManager){}
  destroy(){if(this.canvas&&this.textures.exists(key))this.textures.remove(key)}
  private pixels(sheet:string,index:number){
    const id=sheet+':'+index,cached=this.art.get(id);
    if(cached)return cached;
    if(!this.textures.exists(sheet))return;
    const frame=this.textures.getFrame(sheet,index);
    if(!frame||frame.cutWidth!==CELL||frame.cutHeight!==CELL)return;
    const c=this.sourceCtx??=Object.assign(document.createElement('canvas'),{width:CELL,height:CELL})
      .getContext('2d',{willReadFrequently:true})??undefined;
    if(!c)return;
    c.clearRect(0,0,CELL,CELL);
    c.drawImage(frame.source.image as CanvasImageSource,frame.cutX,frame.cutY,CELL,CELL,0,0,CELL,CELL);
    const pixels=c.getImageData(0,0,CELL,CELL).data;
    if(this.art.size>=40)this.art.delete(this.art.keys().next().value!);
    this.art.set(id,pixels);
    return pixels;
  }
  frame(source:Pose,family:GuardFamily,air?:GuardianAirPose,acting?:GuardianArticulation,ground=false):Cel|undefined{
    if(source.between===undefined&&!air&&!acting)return;
    const powered=air&&{...air,power:Math.round(air.power*12)/12};
    const pair=source.sheet+':'+source.index+':'+(source.between??'-');
    const stamp=(acting?acting.action+'/'+acting.phase+'/'+acting.power+'/'+Number(ground):'-')+':'+pair+':'+(powered?powered.stage+powered.power:'-')+':'+source.scale+':'+source.anchor.join(',');
    if(stamp===this.previousId)return this.previous;
    const from=this.pixels(source.sheet,source.index);
    if(!from)return;
    let registered=this.registered.get(pair);
    if(source.between!==undefined&&!registered){
      const target=this.pixels(source.sheet,source.between);
      if(target){
        registered=guardianRegistration(from,target);
        if(this.registered.size>=80)this.registered.delete(this.registered.keys().next().value!);
        this.registered.set(pair,registered);
      }
    }
    if(!registered&&!powered&&!acting)return;
    if(!this.canvas){
      this.canvas=this.textures.createCanvas(key,SIDE,SIDE)??undefined;
      this.canvas?.setFilter(Phaser.Textures.FilterMode.NEAREST);
    }
    const tex=this.canvas;if(!tex)return;
    const ctx=tex.context,buffer=this.buffer??=ctx.createImageData(SIDE,SIDE);
    let native=0;
    for(let i=from.length-1;i>=3;i-=4)if(from[i]>16){native=Math.floor(i/(CELL*4))+1;break}
    const edge=paintBossPixels(from,CELL,CELL,buffer.data,SIDE,PAD,
      guardianBetweenMesh(registered,family,powered,acting,ground?native:undefined));
    const ax=PAD+CELL*source.anchor[0],ay=PAD+CELL*source.anchor[1],sy=source.scaleY??source.scale;
    ctx.putImageData(buffer,0,0);tex.refresh();
    this.previousId=stamp;
    return this.previous={edge:(edge+1-ay)*sy,nativeEdge:(PAD+native-ay)*sy,pose:{...source,sheet:key,index:0,anchor:[ax/SIDE,ay/SIDE]}};
  }
}
