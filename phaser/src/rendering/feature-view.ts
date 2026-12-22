import type Phaser from 'phaser';
import type {Expedition} from '../world/expedition';
import type {FieldObject} from '../world/features';

type Image=Phaser.GameObjects.Image;


export function featureFrame(o:FieldObject){
  if(o.event)return 'event-'+o.event.scene+'-'+Number(o.done);
  if(o.ruin)return 'feature-'+o.kind+'-'+Number(o.restored);
  return o.choices?'gallery-relic-1':'feature-'+o.kind;
}

export class FeatureView{
  private readonly images=new Map<FieldObject,Image>();
  private readonly atlas:string;
  constructor(private scene:Phaser.Scene,private run:Expedition){
    this.atlas='land-'+run.r.theme;
  }
  draw(g:Phaser.GameObjects.Graphics,left:number,top:number,time:number){
    const {features,r,arena:{p}}=this.run;
    if(features.companion){
      const x=p.cx-p.face*28,y=p.cy-22+Math.sin(time*4)*6;
      g.fillStyle(0x87e6c4,.16).fillCircle(x,y,13).fillStyle(0xcdf5db).fillCircle(x,y,4);
    }
    if(r.gallery){
      const {landings}=r.gallery;
      for(const [tx,ty] of landings){
        const x=tx*32+16,y=ty*32;
        if(x<left-25||x>left+665||y<top||y>top+425)continue;
        g.fillStyle(0x1d2123,.88).fillRoundedRect(x-11,y-39,22,22,4)
          .lineStyle(1,0xcabc89,.78).strokeRoundedRect(x-11,y-39,22,22,4)
          .fillStyle(0x9ae6d2,.30).fillCircle(x,y-28,8)
          .fillStyle(0xc9f0cf,.95).fillTriangle(x,y-34,x-4,y-28,x+4,y-28)
          .fillTriangle(x,y-22,x-4,y-28,x+4,y-28);
      }
    }
    for(const o of features.objects){
      const {x,y}=o;
      const hidden=x<left-150||x>left+790||y<top-12||y>top+530||o.done&&o.effect.startsWith('break');
      let image=this.images.get(o);
      if(hidden){image?.setVisible(false);continue}
      const frame=featureFrame(o);
      if(!image){
        image=this.scene.add.image(x,y,this.atlas,frame).setOrigin(.5,1).setDepth(.08);
        this.images.set(o,image);
      }
      if(image.frame.name!==frame)image.setFrame(frame);
      image.setVisible(true).setAlpha(o.done&&!o.restored?.56:1);
      const warning=!o.done&&['plant','alarm','icicle'].includes(o.effect)&&o.elapsed>0;
      const danger=warning||o.effect==='fungus'&&o.elapsed>=10;
      if(danger)image.setTint(0xff7959);else if(image.isTinted)image.clearTint();
      if(o.done)continue;
      const color=danger?0xff7855:o.effect==='event'?0xffd385:0x84e8d9;
      const height=o.ruin?108:45;
      for(let j=0;j<4;j++){
        const dx=Math.sin(time*.7+j*2.1)*(o.ruin?90:19);
        const dy=(time*8+j*25)%height;
        g.fillStyle(color,.7).fillRect(x+dx,y-14-dy,2,2);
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
