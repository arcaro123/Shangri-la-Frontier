import type Phaser from 'phaser';
import {IMPACT_LIFE,type ImpactMaterial,type MaterialImpact} from '../combat/material-contact';

const profiles:Record<ImpactMaterial,{edge:number;light:number;chip:number;spread:number}>={
  iron:{edge:0xe89349,light:0xfff0b2,chip:0xe4c5a6,spread:1.04},
  bone:{edge:0xc2a082,light:0xffebc7,chip:0xd9c4a4,spread:.88},
  flesh:{edge:0xca5c4c,light:0xffc88e,chip:0xa74c41,spread:.79},
  slime:{edge:0x65b079,light:0xb8ed89,chip:0x72aa60,spread:.61},
  arcane:{edge:0x847dc1,light:0xdbccfa,chip:0xa599e6,spread:.84},
};
const noise=(seed:number)=>{const a=Math.imul(seed^0x9e3779b9,0x45d9f3b);return ((a^(a>>>13))>>>8)/0xffffff};
type Graphics=Phaser.GameObjects.Graphics;
export function drawMaterialImpacts(g:Graphics,events:readonly MaterialImpact[],tick:number,px:number,py:number,reduced:boolean){
  for(const e of events){
    const age=tick-e.born;
    if(age<0||age>=IMPACT_LIFE||Math.abs(e.x-px)>720||Math.abs(e.y-py)>480)continue;
    const {edge,light,chip,spread}=profiles[e.material],x=Math.round(e.x),y=Math.round(e.y),d=e.face;
    const q=age/IMPACT_LIFE, w=e.weight;
    if(age<=4){
      const size=(1-age*.14)*w,alpha=reduced?.68:.96-age*.145;
      g.fillStyle(edge,alpha*.85)
        .fillTriangle(x-d*4*size,y,x+d*16*size,y-8*size,x+d*3*size,y-2*size)
        .fillTriangle(x-d*4*size,y,x+d*15*size,y+8*size,x+d*3*size,y+1*size);
      g.fillStyle(light,alpha).fillRect(x-2,y-1,4,3);
    }
    if(reduced)continue;
    for(let i=0;i<7;i++){
      const n=noise(e.seed+i*91),m=noise(e.seed+i*27+513);
      const ox=d*(3+(7+i*2.7+12*n)*q*w*spread);
      const oy=(m-.64)*(12+q*42)*w+q*q*15;
      const sx=Math.round(x+ox),sy=Math.round(y+oy),alpha=(1-q)*(i<3?.9:.71);
      if(e.material==='iron'&&i<4){
        const tail=(5+5*n)*(1-q*.65)*w;
        g.lineStyle(i===0?2:1,edge,alpha).lineBetween(sx-d*tail,sy+(oy<0?tail*.62:-tail*.38),sx,sy)
          .fillStyle(light,alpha).fillRect(sx,sy,2,i===0?2:1);
      }else if(e.material==='arcane'){
        g.fillStyle(i%2?edge:light,alpha).fillTriangle(sx-2,sy,sx,sy-3,sx+2,sy)
          .fillTriangle(sx-2,sy,sx+2,sy,sx,sy+3);
      }else{
        const r=(i%3===0?3:2) - Math.floor(q*1.6);
        g.fillStyle(i===0?light:chip,alpha).fillRect(sx,sy,r,r);
      }
    }
  }
}
