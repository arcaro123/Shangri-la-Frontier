import type Phaser from 'phaser';
import type {Expedition} from '../world/expedition';
import {enhancedSecret} from '../world/secret-room';
import {prefs} from '../ui/preferences';
import {fieldLight} from './field-lighting';
import {finishOf} from '../weapons/gear';
import {ink,brass,stoneMix} from './world-material';
import {terrainPalette} from './terrain-tone';

const colors=[0xf1ba86,0xe29d55,0x98ce88,0xa7dfff,0xc0adff,0xffdb91,0xf2a4a4,0x8bdccf];
type Art=Phaser.GameObjects.Graphics;
const path=(g:Art,x:number,y:number,pts:readonly number[])=>{
  for(let i=2;i<pts.length;i+=2)g.lineBetween(x+pts[i-2],y+pts[i-1],x+pts[i],y+pts[i+1]);
};
const symbols=[
  [[-8,6,-6,-3,2,-7,8,-2,7,6,-8,6],[-7,6,-9,-1,-4,1,1,-9,4,-3,8,-4,9,3,5,7,-7,6],[-5,7,0,8,7,3,8,-4,3,-7,-3,-4,-5,7]],
  [[-8,4,0,-8,8,4,-8,4,-5,8,5,8,8,4],[-9,-5,9,-5,5,0,2,2,2,7,7,7,-7,7,-2,7,-2,1,-9,-5],[]],
  [[0,-8,0,5,-5,9,0,5,5,9,0,5,-7,-1,0,2,7,-2],[],[0,-8,6,0,8,5,4,8,-4,8,-8,5,-6,0,0,-8]],
  [[],[0,-9,0,9,0,0,-8,-5,8,5,0,0,8,-5,-8,5],[-5,-8,-8,-3,-7,3,-2,8,6,7,8,4,1,4,-3,0,-5,-8]],
  [[-8,3,-4,-2,0,3,4,-2,8,3],[-8,4,-5,-3,-2,4,1,-3,4,4,7,-3,9,4],[-8,6,-5,-6,-2,6,1,-6,4,6,7,-6,9,6]],
  [[-8,5,-8,-5,-4,0,0,-7,4,0,8,-5,8,5,-8,5],[-6,8,-6,-4,0,-8,6,-4,6,8,-6,8],[]],
  [[-7,-6,7,-6,7,3,0,8,-7,3,-7,-6],[5,-7,8,-4,6,0,2,0,-6,8,-9,5,0,-4,1,-8,5,-7],[-8,8,-1,1,-5,-3,1,1,8,-7,7,-2,-2,5,-5,2,-2,5,-6,9]],
  [[-9,3,-6,0,-3,1,0,4,3,3,6,0,9,1],[-8,5,-5,0,-4,-6,0,-8,4,-6,5,0,8,5,-8,5,0,5,0,8],[-8,7,-8,-5,-4,-6,0,-4,4,-6,8,-5,8,7,4,6,0,8,-4,6,-8,7,0,8,0,-4]],
] as const;
export class SecretView{
  private readonly art:Art;
  private readonly light:Phaser.GameObjects.Image;
  private readonly offers:Phaser.GameObjects.Image[]=[];
  constructor(private readonly scene:Phaser.Scene){
    this.art=scene.add.graphics().setDepth(.72);
    this.light=fieldLight(scene,.70).setVisible(false);
  }
  draw(run:Expedition,left:number,top:number,time:number){
    const g=this.art.clear(),r=run.r,p=run.arena.p;
    this.light.setVisible(false);
    for(const item of this.offers)item.setVisible(false);
    if(!enhancedSecret(r))return;
    const c=colors[r.id],stone=stoneMix(terrainPalette(r.theme).shadow,terrainPalette(r.theme).rim,.30),onscreen=(x:number,y:number)=>x>=left-90&&x<=left+730&&y>=top-45&&y<=top+440;
    const age=run.secretPulse?(run.arena.ticks-run.secretPulse.tick)/60:10;
    const pulse=prefs.reduceMotion?1:.66+.24*Math.sin(time*3.1);
    // Tiny fractures are visible only at arm's length. No map marker or label.
    for(const [i,s] of r.secrets.entries()){
      const x=s.mouth[0]*32+16,y=s.mouth[1]*32;
      if(!onscreen(x,y))continue;
      if(!run.transit.found.has(i)){
        if(Math.abs(p.cx-x)<166&&Math.abs(p.cy-(y-24))<76){
          g.lineStyle(1,c,.64*pulse);
          path(g,x,y,[-10,-38,-5,-32,-7,-27,1,-21,-1,-13,6,-8]);
          path(g,x,y,[-7,-27,-14,-25,-17,-18]);
          g.fillStyle(c,.8*pulse).fillRect(x-9,y-38,2,3).fillRect(x+5,y-10,2,2);
        }
      }else if(age<1.6&&run.secretPulse?.kind==='found'&&!prefs.reduceMotion){
        for(let j=0;j<7;j++){
          const dx=Math.cos(j*2.4)*age*47,dy=-age*(12+j*4);
          g.fillStyle(c,.8*(1-age/1.6)).fillRect(x+dx,y-14+dy,2,2);
        }
      }
    }
    if(!run.transit.found.size)return;
    for(const o of r.objects){
      if(o.kind!=='lore'||!o.id||!onscreen(o.x,o.y))continue;
      const {x,y}=o,dark=ink;
      if(o.id.startsWith('stone')){
        const j=Number(o.id.slice(5)),lit=run.solved?run.r.mystery!.answer.includes(j):run.steps.includes(j);
        g.fillStyle(dark,.98).fillRect(x-17,y-5,34,5).fillRoundedRect(x-13,y-36,26,32,4)
          .lineStyle(2,c,lit?.95:.43).strokeRoundedRect(x-13,y-36,26,32,4)
          .fillStyle(c,lit?.25:.05).fillCircle(x,y-21,10)
          .lineStyle(1.7,lit?0xffefd0:c,lit?.98:.75);
        const glyph=symbols[r.id][j];
        if(glyph.length)path(g,x,y-21,glyph);
        else g.strokeCircle(x,y-21,5).lineBetween(x-8,y-21,x-11,y-21).lineBetween(x+8,y-21,x+11,y-21)
          .lineBetween(x,y-29,x,y-32).lineBetween(x,y-13,x,y-10);
        if(lit)g.fillStyle(0xffefd0).fillRect(x-3,y-9,6,2);
        continue;
      }
      if(o.id==='clue'){
        // Broken arch, sockets, and a small lit lectern distinguish the puzzle.
        for(let j=0;j<10;j++){
          const w=[17,31,40,47,50,51,51,51,51,52][j],yy=y-90+j*9;
          g.fillStyle(dark,.58).fillRect(x-w,yy,w*2,9);
          for(const d of [-1,1]){
            const a=x+d*(w-5)-4;
            g.fillStyle(stone,.94).fillRect(a,yy+1,9,8)
              .fillStyle(stoneMix(stone,brass,.50),.45).fillRect(a+1,yy+1,6,1);
          }
        }
        g.fillStyle(stone,.9).fillRect(x-57,y-4,17,4).fillRect(x+40,y-4,17,4);
        g.fillStyle(dark,1).fillRoundedRect(x-16,y-34,32,34,4)
          .lineStyle(1,c,.85).strokeRoundedRect(x-16,y-34,32,34,4);
        path(g,x,y,[-10,-26,0,-23,10,-26]);path(g,x,y,[-9,-21,0,-18,9,-21]);
        const n=r.mystery!.rule==='switch'?3:r.mystery!.answer.length;
        const wrong=age<.8&&run.secretPulse?.kind==='wrong';
        for(let i=0;i<n;i++){
          const k=x+(i-(n-1)/2)*17,z=y-62;
          const filled=r.mystery!.rule==='switch'?(run.solved?r.mystery!.answer:run.steps).includes(i):run.solved||i<run.steps.length;
          g.fillStyle(dark,1).fillCircle(k,z,6).lineStyle(1.5,wrong?0xff8a91:c,filled?1:.62).strokeCircle(k,z,6);
          if(filled)g.fillStyle(0xffe6aa).fillCircle(k,z,3);
          if(wrong){path(g,k,z,[-3,-3,3,3]);path(g,k,z,[3,-3,-3,3]);}
        }
        if(!this.light.visible)this.light.setTint(c).setAlpha(.13).setDisplaySize(116,116).setPosition(x,y-54).setVisible(true);
      }
      if(o.id==='return'&&run.solved){
        g.fillStyle(dark,.94).fillRoundedRect(x-13,y-25,26,25,4)
          .lineStyle(1.8,c,.94).strokeRoundedRect(x-13,y-25,26,25,4);
        path(g,x,y,[6,-9,-7,-9,-7,-19,0,-19,-7,-19,-3,-23,-7,-19,-3,-15]);
      }
      if(o.id==='vault'){
        const glow=run.solved&&!run.secretReward&&!run.secretOffering;
        g.fillStyle(dark,.99).fillRoundedRect(x-23,y-21,46,21,4).fillRoundedRect(x-14,y-34,28,20,5)
          .lineStyle(1.5,c,glow?1:.37).strokeRoundedRect(x-23,y-21,46,21,4);
        g.fillStyle(c,glow?.78*pulse:.32).fillTriangle(x,y-46,x-7,y-32,x+7,y-32)
          .fillTriangle(x,y-24,x-7,y-32,x+7,y-32);
        if(run.secretReward)g.lineStyle(1.6,c,.68).lineBetween(x-5,y-33,x-1,y-29).lineBetween(x-1,y-29,x+6,y-38);
        if(glow)this.light.setTint(c).setAlpha(.17).setDisplaySize(100,100).setPosition(x,y-37).setVisible(true);
      }
    }
    if(run.secretOffering)run.secretPads.forEach(({x,y,gear},i)=>{
      if(!onscreen(x,y))return;
      const style=finishOf(gear),color=style.color,active=run.secretPad===i;
      g.fillStyle(ink,1).fillRoundedRect(x-18,y-6,36,6,2)
        .fillStyle(stone).fillRect(x-10,y-18,20,12)
        .lineStyle(1.4,color,active?1:.75).strokeEllipse(x,y-7,37,11)
        .lineBetween(x-10,y-18,x+10,y-18);
      const h=y-36-(prefs.reduceMotion?0:Math.sin(time*3+i*Math.PI)*1.6);
      g.fillStyle(0x131a26,.95).fillRoundedRect(x-18,h-16,36,33,7)
        .lineStyle(1.2,color,.74).strokeRoundedRect(x-18,h-16,36,33,7);
      const key='hud-weapon_'+gear.id;
      const image=this.offers[i]??=this.scene.add.image(x,h,key).setDepth(.73);
      if(image.texture.key!==key)image.setTexture(key);
      image.setPosition(x,h).setDisplaySize(31,31).setTint(style.tint).setVisible(true);
      // A linked pair of stones: losing one choice closes both. Holding
      // still fills a short arc; walk off before it completes to defer.
      const k=h-21;
      if(i===0){g.lineStyle(1,color,.9);path(g,x,k,[-7,1,-1,-3,3,-3,-1,3,7,-1]);}
      else g.fillStyle(color,.93).fillTriangle(x,k-5,x-6,k,x+6,k).fillTriangle(x,k+5,x-6,k,x+6,k);
      if(active){
        g.lineStyle(1,0x151925,.9).strokeCircle(x,h,21).lineStyle(2.2,color,1);
        g.beginPath().arc(x,h,21,-Math.PI/2,-Math.PI/2+Math.PI*2*run.secretMeter).strokePath();
      }
    });
  }
}
