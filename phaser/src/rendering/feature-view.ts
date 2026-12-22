import type Phaser from 'phaser';
import type {Expedition} from '../world/expedition';
import type {FieldObject} from '../world/features';
import {sceneryTexture} from './special-scenery';

type Image=Phaser.GameObjects.Image;


export function featureFrame(o:FieldObject){
  if(o.event)return 'event-'+o.event.scene+'-'+Number(o.done);
  if(o.ruin)return 'feature-'+o.kind+'-'+Number(o.restored);
  return o.choices?'gallery-relic-1':'feature-'+o.kind;
}

export class FeatureView{
  private readonly images=new Map<FieldObject,Image>();
  private readonly atlas:string;
  private readonly grounding:Phaser.GameObjects.Graphics;
  constructor(private scene:Phaser.Scene,private run:Expedition){
    this.atlas='land-'+run.r.theme;
    this.grounding=scene.add.graphics().setDepth(.07);
  }
  draw(g:Phaser.GameObjects.Graphics,left:number,top:number,time:number){
    const {features,r,arena:{p}}=this.run;
    const ground=this.grounding.clear();
    if(features.companion){
      const x=p.cx-p.face*28,y=p.cy-22+Math.sin(time*4)*6;
      g.fillStyle(0x87e6c4,.16).fillCircle(x,y,13).fillStyle(0xcdf5db).fillCircle(x,y,4);
    }
    if(r.gallery){
      const {landings}=r.gallery;
      for(const [tx,ty] of landings){
        const x=tx*32+16,y=ty*32;
        if(x<left-25||x>left+665||y<top||y>top+425)continue;
        // Cut into the platform's stone trim rather than hovering at head height.
        ground.fillStyle(0x222d31,.90).fillRect(x-9,y-12,18,12)
          .fillStyle(0x817865,.65).fillRect(x-9,y-12,18,2)
          .fillStyle(0x4ca796,.55).fillRect(x-11,y-1,22,1)
          .fillStyle(0xaddbc3,.83).fillTriangle(x,y-9,x-3,y-5,x+3,y-5)
          .fillTriangle(x,y-2,x-3,y-5,x+3,y-5);
      }
    }
    for(const o of features.objects){
      const {x,y}=o;
      const hidden=x<left-150||x>left+790||y<top-12||y>top+530||o.done&&o.effect.startsWith('break');
      let image=this.images.get(o);
      if(hidden){image?.setVisible(false);continue}
      const theme=r.exterior&&x>=r.exterior[0]*32&&x<r.exterior[1]*32?'exterior':r.theme;
      const sceneKey=sceneryTexture(this.scene,o,theme);
      const texture=sceneKey??this.atlas,frame=sceneKey?undefined:featureFrame(o);
      if(!image){
        image=this.scene.add.image(x,y,texture,frame).setOrigin(.5,1).setDepth(.08);
        this.images.set(o,image);
      }
      if(image.texture.key!==texture)image.setTexture(texture,frame);
      else if(frame&&image.frame.name!==frame)image.setFrame(frame);
      image.setPosition(x,y).setVisible(true).setAlpha(!sceneKey&&o.done&&!o.restored?.75:1);
      const warning=!o.done&&['plant','alarm','icicle'].includes(o.effect)&&o.elapsed>0;
      const danger=warning||o.effect==='fungus'&&o.elapsed>=10;
      if(danger)image.setTint(0xff7959);else if(image.isTinted)image.clearTint();
      if(!sceneKey){
        const width=Math.min(96,image.width*.88);
        ground.fillStyle(0x111921,.55).fillEllipse(x,y-1,width,5);
      }
      if(o.done)continue;
      const color=danger?0xff7855:o.effect==='event'?0xffd385:0x84e8d9;
      // The ambient detail stays inside the set instead of swarming over its facade.
      const height=sceneKey?33:39;
      for(let j=0;j<(sceneKey?3:4);j++){
        const dx=Math.sin(time*.7+j*2.1)*(sceneKey?18:12);
        const dy=(time*(sceneKey?4:8)+j*13)%height;
        g.fillStyle(color,sceneKey?.25:.52).fillRect(Math.round(x+dx),Math.round(y-17-dy),1,1);
      }
      if(o.effect.startsWith('break')){
        g.lineStyle(1,0xfde0a0,.8).lineBetween(x-6,y-30,x-1,y-36).lineBetween(x-1,y-36,x+1,y-31)
          .lineBetween(x+1,y-31,x+6,y-36);
      }
      if(warning){
        g.fillStyle(0x1b1414).fillRect(x-20,y-66,40,5);
        g.fillStyle(color).fillRect(x-19,y-65,38*o.elapsed/1.2,3);
      }
    }
  }
}
