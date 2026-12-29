import type Phaser from 'phaser';
import {finishOf} from '../weapons/gear';
import type {WeaponLoot} from '../world/weapon-loot';
import {prefs} from '../ui/preferences';
import {brass,ink,stoneMix} from './world-material';

export class WeaponLootView{
  private readonly plinths:Phaser.GameObjects.Graphics;
  private readonly outlines:Phaser.GameObjects.Graphics;
  private readonly icons:Phaser.GameObjects.Image[]=[];
  constructor(private scene:Phaser.Scene){
    this.plinths=scene.add.graphics().setDepth(.94);
    this.outlines=scene.add.graphics().setDepth(2.55);
  }
  draw(loot:WeaponLoot,left:number,top:number){
    const g=this.outlines.clear(),stone=this.plinths.clear(),near=loot.nearest();
    let used=0;
    for(const d of [...loot.pillars,...loot.drops]){
      const pillar=d.pillar!==undefined;
      if(d.x<left-60||d.x>left+700||d.y<top-50||d.y>top+410)continue;
      if(pillar){
        const x=d.x,y=d.y,open=loot.open(d),rim=near===d?0xffdda1:open?0xa58055:0x57524b;
        stone.fillStyle(ink,.68).fillEllipse(x,y,54,8)
          .fillStyle(0x28272d).fillRect(x-19,y-7,38,7).fillRect(x-13,y-36,26,29)
          .fillStyle(0x49474b).fillRect(x-11,y-34,18,26)
          .fillStyle(0x60534b).fillRect(x-18,y-41,36,6).fillRect(x-16,y-10,32,4)
          .fillStyle(rim).fillRect(x-17,y-41,34,2).fillRect(x-11,y-32,3,18)
          .fillStyle(0x201e23).fillRect(x+5,y-23,5,13).fillRect(x-6,y-16,9,2);
        // Engraved bronze diamond, sunk into the front face.
        stone.fillStyle(ink).fillPoints([{x,y:y-30},{x:x+6,y:y-24},{x,y:y-18},{x:x-6,y:y-24}],true);
        stone.fillStyle(rim).fillPoints([{x,y:y-28},{x:x+4,y:y-24},{x,y:y-20},{x:x-4,y:y-24}],true);
        if(!open)continue;
        if(near===d)g.fillStyle(rim).fillTriangle(x-5,y-81,x+5,y-81,x,y-76);
      }
      const i=used++,style=finishOf(d.gear);
      const key=pillar&&this.scene.textures.exists('held_'+d.gear.id)?'held_'+d.gear.id:'weapon_'+d.gear.id;
      const size=pillar?55:39;
      const image=this.icons[i]??=this.scene.add.image(0,0,key).setDepth(2.56);
      image.setDepth(pillar?1.8:2.56);
      if(image.texture.key!==key)image.setTexture(key);
      const rim=stoneMix(style.color,brass,.24);
      const v=pillar?{x:d.x,y:d.y-52,angle:-14}:prefs.reduceMotion?{x:d.x,y:d.y-7,angle:-24}:loot.visual(d);
      image.setOrigin(.5,.62).setDisplaySize(size,size).setPosition(Math.round(v.x),Math.round(v.y)).setAngle(v.angle).setTint(pillar?0xffffff:style.tint).setVisible(true);
      if(pillar)continue;
      g.fillStyle(ink,.78).fillEllipse(d.x,d.y-1,36,8).fillStyle(ink,.43).fillEllipse(d.x,d.y-2,26,5);
      const x=Math.round(d.x),y=Math.round(d.y);
      g.fillStyle(rim,near===d?.85:.45).fillRect(x-13,y-3,5,1).fillRect(x+8,y-3,5,1);
      if(near===d)g.fillStyle(rim,.9).fillRect(Math.round(v.x)-3,Math.round(v.y)-24,7,2)
        .fillRect(Math.round(v.x)-1,Math.round(v.y)-22,3,2);
    }
    for(let i=used;i<this.icons.length;i++)this.icons[i].setVisible(false);
  }
}
