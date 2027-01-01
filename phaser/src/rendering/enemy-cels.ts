import Phaser from 'phaser';
import type {Pose} from '../animations/poses';
import type {CreatureCadence} from '../animations/creature';
import type {EnemyJump} from '../animations/enemy-jump';
import {enemySilhouette,enemyBlendMesh,enemyJumpMesh,enemyCellSide,enemyCelPad,novelEnemyCel} from '../animations/enemy-cel-mesh';
import {paintBossPixels} from './boss-pixels';

const S=enemyCellSide,P=enemyCelPad,D=S+P*2,LIMIT=64;
type Source={data:Uint8ClampedArray;shape:ReturnType<typeof enemySilhouette>};
type Entry={id:string;used:number;texture:Phaser.Textures.CanvasTexture};

/** Private bounded cels; exact source frames still draw during the first
 * half of each cel. A bridge remaps one source silhouette by integer pixels
 * (no second image, opacity layer, smear, or alteration of attack timing). */
export class EnemyCels{
  private readonly cache=new Map<string,Entry>();
  private readonly sources=new Map<string,Source>();
  private readonly duplicates=new Set<string>();
  private scratch?:CanvasRenderingContext2D;
  private pixels?:ImageData;
  private tick=0;
  private next=0;
  private work=0;
  constructor(private readonly textures:Phaser.Textures.TextureManager){}
  beginFrame(){this.tick++;this.work=0}
  destroy(){for(const entry of this.cache.values())this.textures.remove(entry.texture.key);this.cache.clear();this.sources.clear();this.duplicates.clear()}
  private get(sheet:string,index:number):Source|undefined{
    const id=sheet+':'+index,previous=this.sources.get(id);
    if(previous)return previous;
    if(!this.textures.exists(sheet))return;
    const f=this.textures.getFrame(sheet,index);
    if(!f||f.cutWidth!==S||f.cutHeight!==S)return;
    if(!this.scratch){
      const canvas=document.createElement('canvas');canvas.width=canvas.height=S;
      this.scratch=canvas.getContext('2d',{willReadFrequently:true})??undefined;
    }
    const c=this.scratch;if(!c)return;
    c.clearRect(0,0,S,S);c.drawImage(f.source.image as CanvasImageSource,f.cutX,f.cutY,S,S,0,0,S,S);
    const data=c.getImageData(0,0,S,S).data,source={data,shape:enemySilhouette(data)};
    if(this.sources.size>=72)this.sources.delete(this.sources.keys().next().value!);
    this.sources.set(id,source);return source;
  }
  frame(p:Pose,c:CreatureCadence,jump?:EnemyJump):Pose|undefined{
    if(!jump&&(c.next<0||c.fraction<.50||p.index===c.next))return;
    const id=p.sheet+':'+p.index+':'+(jump?'jump'+jump.style+jump.cel:'bridge'+c.next);
    if(this.duplicates.has(id))return;
    const anchor:[number,number]=[(P+S*p.anchor[0])/D,(P+S*p.anchor[1])/D];
    const existing=this.cache.get(id);
    // Source sheets are shared among ordinary and variant sizes. The texture
    // is identical, the scale/pivot always come from the current actor.
    if(existing){existing.used=this.tick;return {...p,sheet:existing.texture.key,index:0,anchor}}
    if(this.work>=8)return;
    this.work++;
    const a=this.get(p.sheet,p.index);if(!a||a.shape.bottom<0)return;
    const b=jump?undefined:this.get(p.sheet,c.next);
    if(!jump&&(!b||b.shape.bottom<0))return;
    const mesh=jump?enemyJumpMesh(jump,a.shape,S*p.anchor[0]):enemyBlendMesh(a.shape,b!.shape);
    const pixels=this.pixels??=new ImageData(D,D);
    paintBossPixels(a.data,S,S,pixels.data,D,P,mesh);
    if(!novelEnemyCel(pixels.data,a.data)||(b&&!novelEnemyCel(pixels.data,b.data))){
      if(this.duplicates.size>=128)this.duplicates.delete(this.duplicates.values().next().value!);
      this.duplicates.add(id);return;
    }
    let texture:Phaser.Textures.CanvasTexture|undefined;
    if(this.cache.size<LIMIT){
      texture=this.textures.createCanvas('vortex-normal-cel-'+this.next++,D,D)??undefined;
      texture?.setFilter(Phaser.Textures.FilterMode.NEAREST);
    }else{
      let oldest:Entry|undefined;
      for(const row of this.cache.values())if(row.used!==this.tick&&(!oldest||row.used<oldest.used))oldest=row;
      if(!oldest)return;
      this.cache.delete(oldest.id);texture=oldest.texture;
    }
    if(!texture)return;
    texture.context.putImageData(pixels,0,0);texture.refresh();
    const pose={...p,sheet:texture.key,index:0,anchor};
    this.cache.set(id,{id,used:this.tick,texture});return pose;
  }
}
