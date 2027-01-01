import Phaser from 'phaser';
import type {Pose} from '../animations/poses';
import type {XY} from '../animations/boss-rig';
import {spiderMesh,type SpiderPounce} from '../animations/spider-pounce';
import {paintBossPixels} from './boss-pixels';

const CELL=128,PAD=16,SIDE=CELL+PAD*2,key='vortex-spider-pounce-cel';
type PounceCel={pose:Pose;footprint:XY[];edge:number};

/** One small, nearest-neighbour compositor for the active Queen pounce.
 * Keep one GPU texture and repaint at 24 Hz, not at render cadence. */
export class SpiderPounceCels{
  private canvas?:Phaser.Textures.CanvasTexture;
  private sourceCtx?:CanvasRenderingContext2D;
  private readonly sourceCells=new Map<string,Uint8ClampedArray>();
  private buffer?:ImageData;
  private cells?:PounceCel;
  private tickKey='';
  private readonly columns=new Int16Array(SIDE);
  constructor(private readonly textures:Phaser.Textures.TextureManager){}
  destroy(){if(this.canvas&&this.textures.exists(key))this.textures.remove(key)}
  frame(source:Pose,p:SpiderPounce,seconds:number,status:number):PounceCel|undefined{
    if(!this.textures.exists(source.sheet))return;
    if(p.landing)source={...source,index:11,sheet:source.sheet.replace(/_(idle|walk|hurt|attack)$/,'_attack')};
    if(!this.textures.exists(source.sheet))return;
    const id=source.sheet+':'+source.index,stamp=id+':'+Math.floor(seconds*24)+':'+status;
    if(stamp===this.tickKey)return this.cells;
    const f=this.textures.getFrame(source.sheet,source.index);
    if(!f||f.cutWidth!==CELL||f.cutHeight!==CELL)return;
    if(!this.canvas){
      this.canvas=this.textures.createCanvas(key,SIDE,SIDE)??undefined;
      this.canvas?.setFilter(Phaser.Textures.FilterMode.NEAREST);
    }
    const texture=this.canvas;if(!texture)return;
    let pixels=this.sourceCells.get(id);
    if(!pixels){
      if(!this.sourceCtx){
        const canvas=document.createElement('canvas');canvas.width=canvas.height=CELL;
        this.sourceCtx=canvas.getContext('2d',{willReadFrequently:true})??undefined;
      }
      const c=this.sourceCtx;if(!c)return;
      c.clearRect(0,0,CELL,CELL);
      c.drawImage(f.source.image as CanvasImageSource,f.cutX,f.cutY,CELL,CELL,0,0,CELL,CELL);
      pixels=c.getImageData(0,0,CELL,CELL).data;
      if(this.sourceCells.size>=18)this.sourceCells.delete(this.sourceCells.keys().next().value!);
      this.sourceCells.set(id,pixels);
    }
    const ctx=texture.context,buffer=this.buffer??=ctx.createImageData(SIDE,SIDE);
    const edge=paintBossPixels(pixels,CELL,CELL,buffer.data,SIDE,PAD,spiderMesh(p),this.columns);
    const anchorX=PAD+CELL*source.anchor[0],anchorY=PAD+CELL*source.anchor[1];
    const sy=source.scaleY??source.scale,footprint:XY[]=[];
    for(const [x,y] of this.columns.entries())if(y>=0)footprint.push([(x+.5-anchorX)*source.scale,(y+1-anchorY)*sy]);
    ctx.putImageData(buffer,0,0);texture.refresh();
    this.tickKey=stamp;
    return this.cells={edge:(edge+1-anchorY)*sy,footprint,
      pose:{...source,sheet:key,index:0,anchor:[anchorX/SIDE,anchorY/SIDE]}};
  }
}

export function pounceContrast(g:Phaser.GameObjects.Graphics,x:number,feet:number,w:number,h:number,amount:number){
  if(amount<=.02)return;
  // Layer behind the original sprite, never in front of hazards or the HUD.
  for(let i=0;i<4;i++)g.fillStyle(0x080e17,amount*(.045+i*.013))
    .fillEllipse(x,feet-h*.55,w*(1.9-i*.20),h*(1.21-i*.14));
}
