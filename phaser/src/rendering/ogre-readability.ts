import type Phaser from 'phaser';
import {ogreCross,type OgreController} from '../bosses/ogre';
import {clamp} from '../core/types';

type Graphics=Phaser.GameObjects.Graphics;

/** Ground stamp with the exact damaging width. The centre empties towards
 * the impact moment; no blinking, and the same shape works in reduced motion. */
export function drawOgreCross(g:Graphics,b:OgreController){
  const {warning,zones}=b.special;
  if(!b.pace||b.e.dead||warning<=0)return;
  const {half}=ogreCross,y=b.f.floor;
  const progress=1-clamp(warning/(ogreCross.warning+(b.pace?.warning??0)),0,1);
  for(const x of zones){
    const l=x-half,r=x+half;
    g.fillStyle(0x1e151b,.86).fillRect(l,y-8,half*2,8);
    g.fillStyle(0xd87853,.82).fillRect(l,y-3,half*2,3);
    g.fillStyle(0xffcc89,.94).fillRect(l,y-5,Math.round(half*2*progress),2);
    g.lineStyle(2,0xf5ab74,.9).lineBetween(l,y-3,l,y-17).lineBetween(r,y-3,r,y-17);
    g.lineStyle(1,0xfbc493,.8).strokeTriangle(x,y-7,x-5,y-15,x+5,y-15);
  }
}

export function drawOgreBrace(g:Graphics,b:OgreController,x:number,feet:number){
  if(!b.readableDuel||b.e.dead)return;
  if(b.exposed!==undefined){
    const a=clamp(.26+b.exposed*.62,0,1),y=feet-b.e.h*.35;
    for(const d of [-1,1]){
      const near=x+d*(b.e.w*.51+4);
      g.lineStyle(2,0xaccfba,a).lineBetween(near,y-7,near+d*7,y-14)
        .lineBetween(near,y+3,near+d*10,y+6);
    }
    return;
  }
  if(b.tele<=0||!b.action||!b.e.ground)return;
  const q=1-b.tele/Math.max(b.tele,b.tell),d=b.e.face<0?-1:1;
  const color=0xf5bf77,alpha=.46+q*.5;
  if(b.action==='charge'){
    for(let i=0;i<3;i++){
      const front=x+d*(b.e.w*.55+8+i*12),y=feet-9;
      g.lineStyle(2,color,alpha-i*.11).beginPath().moveTo(front-d*5,y-5)
        .lineTo(front,y).lineTo(front-d*5,y+5).strokePath();
    }
  }else if(b.action==='slam'){
    for(const s of [-1,1]){
      const p=x+s*b.e.w*.60;
      g.lineStyle(2,color,alpha).beginPath().moveTo(p-s*5,feet-12)
        .lineTo(p,feet-17).lineTo(p+s*5,feet-12).strokePath();
    }
  }else{
    const p=x+d*(b.e.w*.52+7),y=feet-b.e.h*.52;
    g.lineStyle(2,color,alpha).beginPath().moveTo(p-d*7,y-9)
      .lineTo(p+d*5,y-3).lineTo(p+d*10,y+5).strokePath();
  }
}
