import type Phaser from 'phaser';
import {finishOf} from '../weapons/gear';
import type {WeaponLoot} from '../world/weapon-loot';
import {prefs} from '../ui/preferences';
import {brass,ink,stoneMix} from './world-material';

export class WeaponLootView{
  private readonly outlines:Phaser.GameObjects.Graphics;
  private readonly icons:Phaser.GameObjects.Image[]=[];
  constructor(private scene:Phaser.Scene){
    this.outlines=scene.add.graphics().setDepth(2.55);
  }
  draw(loot:WeaponLoot,left:number,top:number){
    const g=this.outlines.clear(),near=loot.nearest();
    let used=0;
    for(const d of loot.drops){
      if(d.x<left-60||d.x>left+700||d.y<top-50||d.y>top+410)continue;
      const i=used++,key='weapon_'+d.gear.id,style=finishOf(d.gear);
      const image=this.icons[i]??=this.scene.add.image(0,0,key).setDepth(2.56);
      if(image.texture.key!==key)image.setTexture(key);
      const rim=stoneMix(style.color,brass,.24);
      const v=prefs.reduceMotion?{x:d.x,y:d.y-7,angle:-24}:loot.visual(d);
      image.setOrigin(.5,.62).setDisplaySize(39,39).setPosition(Math.round(v.x),Math.round(v.y)).setAngle(v.angle).setTint(style.tint).setVisible(true);
      g.fillStyle(ink,.78).fillEllipse(d.x,d.y-1,36,8).fillStyle(ink,.43).fillEllipse(d.x,d.y-2,26,5);
      const x=Math.round(d.x),y=Math.round(d.y);
      g.fillStyle(rim,near===d?.85:.45).fillRect(x-13,y-3,5,1).fillRect(x+8,y-3,5,1);
      if(near===d)g.fillStyle(rim,.9).fillRect(Math.round(v.x)-3,Math.round(v.y)-24,7,2)
        .fillRect(Math.round(v.x)-1,Math.round(v.y)-22,3,2);
    }
    for(let i=used;i<this.icons.length;i++)this.icons[i].setVisible(false);
  }
}
