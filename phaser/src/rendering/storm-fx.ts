import type Phaser from 'phaser';
import type {Shot} from '../combat/projectiles';
import type {Player} from '../player/player';
import {stormChargeTime} from '../weapons/storm-needle';

type Graphics=Phaser.GameObjects.Graphics;
function point(x:number,y:number){return {x:Math.round(x),y:Math.round(y)}}

export function drawStormCharge(g:Graphics,p:Player,t:number,reduced:boolean){
  if(!p.stormCharge)return;
  const scale=p.stormCharge.seconds/stormChargeTime,max=scale>=1;
  const x=p.cx+p.face*23,y=p.cy-11,span=4+scale*9;
  g.fillStyle(0x7855eb,max?.34:.14+scale*.12).fillCircle(x,y,span+5);
  g.lineStyle(max?2:1,0x7763e2,max?.95:.60).strokeCircle(x,y,span+1);
  const phase=reduced?0:t*3.4;
  for(let i=0;i<4;i++){
    const a=phase+i*Math.PI/2,rx=Math.cos(a)*span,ry=Math.sin(a)*span;
    g.fillStyle(i%2?0xa38efd:0x9deaff,.95).fillRect(Math.round(x+rx)-1,Math.round(y+ry)-1,max?3:2,max?3:2);
  }
  g.fillStyle(0x6982f3).fillPoints([point(x,y-span),point(x+span*.53,y),point(x,y+span),point(x-span*.53,y)],true)
    .fillStyle(0xdbfbff).fillPoints([point(x,y-span*.65),point(x+span*.27,y),point(x,y+span*.65),point(x-span*.27,y)],true);
}

export function drawStormShot(g:Graphics,s:Shot,t:number,reduced:boolean){
  const strong=s.kind==='storm_lance',d=Math.sign(s.vx)||1,x=Math.round(s.x),y=Math.round(s.y);
  const length=strong?63:30,r=strong?9:4;
  const shape=(ex:number,hy:number)=>[point(x+d*ex,y),point(x+d*8,y-hy),point(x-d*1,y-hy*.72),
    point(x-d*12,y-hy*.23),point(x-d*length,y),point(x-d*12,y+hy*.32),point(x+d*8,y+hy*.92)];
  g.fillStyle(0x40288b,.48).fillEllipse(x-d*4,y,length*(strong?1.26:1.55),r*3.2)
    .fillStyle(0x6a48dd).fillPoints(shape(strong?26:15,r*1.35),true)
    .fillStyle(0x6ba8ff).fillPoints(shape(strong?24:13,r*.84),true)
    .fillStyle(0xdffaff).fillPoints(shape(strong?22:12,r*.41),true);
  if(!reduced||strong){
    g.lineStyle(strong?2:1,0xacebff,.89);
    for(let i=0;i<(strong?3:1);i++){
      const sign=i%2?1:-1,offset=reduced?0:Math.sin(t*21+i*2)*4;
      g.strokePoints([point(x-d*(5+i*12),y),point(x-d*(13+i*12),y+sign*r+offset),
        point(x-d*(22+i*12),y+sign*r*.78),point(x-d*(28+i*12),y+sign*r*1.45+offset)],false);
    }
  }
}
