import type Phaser from 'phaser';
import type {Landmark} from '../world/region';

export function sealedZone(g:Phaser.GameObjects.Graphics,o:Landmark,locked:boolean,left:number,top:number,time:number){
  const guard=o.kind==='boss',x=o.x,y=o.y,lo=o.left??x-90,hi=o.right??x+90;
  if(hi<left-80||lo>left+720||y<top-50||y>top+510)return;
  const color=guard?0xe292a6:0xcbac73,pulse=locked?.82+.14*Math.sin(time*5):.82;
  // Relic above the centre of each fight; solid stone and shape distinguish
  // a guardian hall (crown) from the ambush chamber (crossed blades).
  if(x>left-45&&x<left+685){
    const c=y-70;
    g.fillStyle(0x191925,.90).fillRoundedRect(x-19,c-18,38,34,5)
      .lineStyle(2,color,.67).strokeRoundedRect(x-19,c-18,38,34,5)
      .fillStyle(color,pulse).fillRect(x-9,c+7,18,3);
    if(guard){
      g.fillStyle(color,pulse).fillRect(x-9,c,18,7)
        .fillTriangle(x-9,c+3,x-11,c-8,x-3,c+1)
        .fillTriangle(x-5,c+1,x,c-10,x+5,c+1)
        .fillTriangle(x+3,c+1,x+11,c-8,x+9,c+3);
    }else{
      g.lineStyle(2,color,pulse).lineBetween(x-8,c-9,x+7,c+4).lineBetween(x+8,c-9,x-7,c+4);
    }
  }
  for(const end of [lo,hi]){
    if(end<left-20||end>left+660)continue;
    g.fillStyle(0x211c28,.94).fillRect(end-5,y-53,10,53)
      .fillStyle(color,pulse).fillRect(end-3,y-53,6,6)
      .fillTriangle(end,y-45,end-3,y-40,end+3,y-40);
    if(locked){
      const start=Math.max(o.ceiling??y-280,top-5),bottom=Math.min(y,top+365);
      if(bottom<=start)continue;
      g.fillStyle(0x321f2a,.68).fillRect(end-6,start,12,bottom-start)
        .lineStyle(2,color,.75).lineBetween(end-5,start,end-5,bottom).lineBetween(end+5,start,end+5,bottom);
      for(let j=start+5;j<bottom-5;j+=13)g.lineStyle(1,color,.6).lineBetween(end-3,j+4,end+3,j);
    }
  }
}
