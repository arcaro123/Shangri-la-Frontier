import type Phaser from 'phaser';
import type {Landmark} from '../world/region';
import {terrainPalette} from './terrain-tone';
import {brass,ink,stoneMix} from './world-material';

/** Environmental ironwork: the monument and jambs remain when the fight
 * ends; only the illuminated seal changes with encounter state. */
export function sealedZone(g:Phaser.GameObjects.Graphics,o:Landmark,locked:boolean,left:number,top:number,time:number,theme='coves',spent=false){
  const guard=o.kind==='boss',x=o.x,y=o.y,lo=o.left??x-90,hi=o.right??x+90;
  if(hi<left-80||lo>left+720||y<top-50||y>top+510)return;
  const {rim,shadow}=terrainPalette(theme),gold=guard?stoneMix(brass,0xdc9e9b,.54):brass;
  const face=stoneMix(shadow,rim,.27);
  const pulse=spent?.24:locked?.78+.12*Math.sin(time*5):.53;
  if(x>left-76&&x<left+716){
    const c=y-70;
    // The monument sits in a shallow vault whose masonry widens down
    // into the same floor as the surrounding arena.
    for(let i=0;i<8;i++){
      const radius=[21,32,41,46,49,49,49,49][i],yy=c-30+i*12;
      g.fillStyle(ink,.52).fillRect(x-radius,yy,radius*2,12)
        .fillStyle(face,.52).fillRect(x-radius,yy,5,11).fillRect(x+radius-5,yy,5,11)
        .fillStyle(rim,.23).fillRect(x-radius+1,yy+1,8,1).fillRect(x+radius-9,yy+1,8,1);
    }
    g.fillStyle(face,.71).fillRect(x-53,y-9,20,7).fillRect(x+33,y-9,20,7);
    // The insignia is part of the central stone relief, joined to its plinth.
    g.fillStyle(shadow,.91).fillRect(x-30,c,60,70).fillRect(x-24,c-20,48,21).fillRect(x-14,c-26,28,8)
      .fillStyle(rim,.36).fillRect(x-30,c,5,67).fillRect(x+25,c,5,67).fillRect(x-23,c-19,46,3)
      .fillRect(x-16,c-25,32,3).fillRect(x-34,y-5,68,5);
    for(let i=0;i<5;i++){
      const n=c+13+i*11;
      g.fillStyle(rim,.23).fillRect(x-27,n,54,1).fillRect(x+(i%2?7:-13),n,1,11);
    }
    g.fillStyle(shadow,.48).fillEllipse(x,y,78,6)
      .fillStyle(gold,pulse).fillRect(x-11,c+7,22,2);
    if(guard){
      g.fillRect(x-9,c,18,6).fillTriangle(x-9,c+3,x-11,c-8,x-3,c+1)
        .fillTriangle(x-5,c+1,x,c-10,x+5,c+1).fillTriangle(x+3,c+1,x+11,c-8,x+9,c+3);
    }else{
      g.lineStyle(2,gold,pulse).lineBetween(x-8,c-9,x+7,c+4).lineBetween(x+8,c-9,x-7,c+4);
    }
  }
  for(const end of [lo,hi]){
    if(end<left-20||end>left+660)continue;
    g.fillStyle(shadow,.92).fillRect(end-7,y-56,14,56).fillRect(end-10,y-4,20,4)
      .fillStyle(rim,.41).fillRect(end-7,y-56,2,52).fillRect(end+5,y-56,2,52)
      .fillRect(end-9,y-56,18,3).fillStyle(gold,pulse).fillRect(end-3,y-52,6,6);
    if(locked){
      const start=Math.max(o.ceiling??y-280,top-5),bottom=Math.min(y,top+365);
      if(bottom<=start)continue;
      g.fillStyle(shadow,.67).fillRect(end-6,start,12,bottom-start)
        .lineStyle(2,gold,.57).lineBetween(end-5,start,end-5,bottom).lineBetween(end+5,start,end+5,bottom);
      for(let j=start+5;j<bottom-5;j+=13)g.lineStyle(1,gold,.49).lineBetween(end-3,j+4,end+3,j);
    }
  }
}
