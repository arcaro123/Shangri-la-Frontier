import type Phaser from 'phaser';
import {finishOf} from '../weapons/gear';
import type {WeaponLoot} from '../world/weapon-loot';
import {prefs} from '../ui/preferences';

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
      const v=prefs.reduceMotion?{x:d.x,y:d.y-7,angle:-24}:loot.visual(d);
      image.setOrigin(.5,.62).setDisplaySize(39,39).setPosition(v.x,v.y).setAngle(v.angle).setTint(style.tint).setVisible(true);
      g.fillStyle(0x121821,.8).fillEllipse(d.x,d.y-1,31,7);
      g.lineStyle(1,style.color,near===d ? .85 : .35).strokeEllipse(d.x,d.y-1,30,6);
      if(near===d)g.fillStyle(style.color,.9).fillTriangle(v.x-3,v.y-24,v.x+3,v.y-24,v.x,v.y-20);
    }
    for(let i=used;i<this.icons.length;i++)this.icons[i].setVisible(false);
  }
}
