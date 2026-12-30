import type Phaser from 'phaser';
import type {Expedition} from '../world/expedition';
import {prefs} from '../ui/preferences';

const inks:Record<string,number>={granada:0xffae6d,gel:0xa7ddff,trampa:0xf9d182,cura:0xa3efad,barrera:0xc8abff,fum:0xd9e1d6};
export class SkillLootView{
  private readonly g:Phaser.GameObjects.Graphics;
  constructor(scene:Phaser.Scene){this.g=scene.add.graphics().setDepth(2.57)}
  draw(run:Expedition,left:number,top:number){
    const g=this.g.clear(),near=run.nearbySkill();
    for(const d of run.skillsOnGround){
      if(d.x<left-60||d.x>left+700||d.y<top-50||d.y>top+410)continue;
      const source=run.r.objects[d.index]??d,t=prefs.reduceMotion||d.at===undefined?1:Math.min(1,Math.max(0,(run.arena.ticks-d.at)/24));
      const x=Math.round(d.x+(source.x-d.x)*(1-t)),y=Math.round(d.y-12-11*(1-t)-Math.sin(t*Math.PI)*25);
      const c=inks[d.skill]??0xacf2f4;
      g.fillStyle(0x171d24,.3+.42*t).fillEllipse(d.x,d.y-1,31,6)
        .fillStyle(c,.27).fillCircle(x,y,17)
        .fillStyle(0x172333).fillPoints([{x:x-10,y:y-5},{x,y:y-12},{x:x+10,y:y-5},{x:x+9,y:y+7},{x:x,y:y+11},{x:x-9,y:y+7}],true)
        .lineStyle(2,c,.93).strokePoints([{x:x-9,y:y-5},{x,y:y-11},{x:x+9,y:y-5},{x:x+8,y:y+6},{x,y:y+10},{x:x-8,y:y+6}],true);
      g.fillStyle(c);
      if(d.skill==='cura')g.fillRect(x-2,y-6,4,12).fillRect(x-6,y-2,12,4);
      else if(d.skill==='gel')g.fillRect(x-1,y-7,2,14).fillRect(x-6,y-1,12,2).lineStyle(1,c).lineBetween(x-4,y-4,x+4,y+4).lineBetween(x+4,y-4,x-4,y+4);
      else if(d.skill==='trampa')g.fillTriangle(x-6,y+5,x-3,y-5,x,y+5).fillTriangle(x,y+5,x+3,y-5,x+6,y+5);
      else if(d.skill==='fum')g.fillEllipse(x,y-3,8,4).fillEllipse(x-3,y+1,8,4).fillEllipse(x+2,y+5,9,3);
      else if(d.skill==='barrera')g.fillTriangle(x-6,y-5,x+6,y-5,x,y+7);
      else g.fillCircle(x,y+1,5).fillRect(x+1,y-7,4,4);
      if(near===d)g.fillStyle(c).fillTriangle(x-5,y-21,x+5,y-21,x,y-16);
    }
  }
}
