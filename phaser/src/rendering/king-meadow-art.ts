import {kingOldMasonry} from './king-masonry';
import type Phaser from 'phaser';
import meadowURL from './art/king-meadow.webp?url';
import type {KingPassage} from '../world/king-passage';

export const meadowWidth=414,meadowHeight=234;
const skyKey='king-meadow-natural',spillKey='king-meadow-spill';
export const jambShape=[[0,0],[0,40],[.014,56],[.011,88],[.021,94],[.020,131],[.035,144],[.054,166],[.068,188],[.13,207],[.20,224]] as const;
const bounds=[[0,234],[0,70],[.03,47],[.09,31],[.22,15],[.39,4],[.59,0],[.82,5],[1,24],[1,234]];

export function loadKingMeadow(scene:Phaser.Scene){
  scene.load.image(skyKey,meadowURL);
}

/** Photo-based background plate at game resolution. World-space masking
 * leaves the existing lintel and collision tiles in front of the view. */
export class KingMeadowArt{
  private readonly rampart:Phaser.GameObjects.Image;
  private readonly jamb:Phaser.GameObjects.Image;
  private readonly plate:Phaser.GameObjects.Image;
  private readonly spill:Phaser.GameObjects.Image;
  constructor(scene:Phaser.Scene,gate:KingPassage){
    const {x,floor}=gate;
    const maskArt=scene.make.graphics({x:0,y:0},false);
    maskArt.fillStyle(0xffffff).fillPoints(bounds.map(([u,v])=>({x:x+u*meadowWidth,y:floor-meadowHeight+v})),true);
    const mask=maskArt.createGeometryMask();
    this.plate=scene.add.image(x,floor-meadowHeight,skyKey).setOrigin(0)
      .setDisplaySize(meadowWidth,meadowHeight).setDepth(-.13).setMask(mask).setAlpha(0);
    scene.events.once('destroy',()=>{mask.destroy();maskArt.destroy()});
    const masonry=kingOldMasonry(scene);
    this.rampart=scene.add.image(x+48,floor-224,masonry).setOrigin(0)
      .setDisplaySize(meadowWidth-48,224).setDepth(-.125);
    const jambArt=scene.make.graphics({x:0,y:0},false);
    jambArt.fillStyle(0xffffff).fillPoints([{x:x-14,y:floor},
      ...jambShape.map(([u,v])=>({x:x+Math.round(u*meadowWidth),y:floor-v})),
      {x:x+73,y:floor-232},{x:x-14,y:floor-232}],true);
    const jambMask=jambArt.createGeometryMask();
    this.jamb=scene.add.image(x-14,floor-232,masonry).setOrigin(0).setCrop(0,0,110,224)
      .setScale(1,232/224).setDepth(-.112).setMask(jambMask).setAlpha(0).setTint(0x958779);
    scene.events.once('destroy',()=>{jambMask.destroy();jambArt.destroy()});
    const tex=scene.textures.exists(spillKey)?null:scene.textures.createCanvas(spillKey,240,100);
    if(tex){
      const ctx=tex.getContext(),r=ctx.createRadialGradient(120,50,5,120,50,45);
      r.addColorStop(0,'rgba(205,179,128,.30)');
      r.addColorStop(.52,'rgba(180,160,119,.15)');
      r.addColorStop(1,'rgba(180,160,119,0)');
      ctx.save();ctx.translate(120,50);ctx.scale(2.58,.85);ctx.translate(-120,-50);
      ctx.fillStyle=r;ctx.fillRect(0,0,240,100);ctx.restore();tex.refresh();
    }
    this.spill=scene.add.image(x-4,floor-11,spillKey).setDepth(-.095).setDisplaySize(256,64).setAlpha(0);
  }
  draw(amount:number,visible:boolean){
    this.jamb.setVisible(visible&&amount>0).setAlpha(Math.min(1,amount*1.6));
    this.rampart.setVisible(visible&&amount<1).setAlpha(1-amount);
    this.plate.setVisible(visible&&amount>0).setAlpha(amount);
    this.spill.setVisible(visible&&amount>0).setAlpha(amount*.85);
  }
}
