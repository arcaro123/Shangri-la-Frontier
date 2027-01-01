import type Phaser from 'phaser';
import {IMPACT_LIFE,type ImpactGesture,type ImpactMaterial,type MaterialImpact} from '../combat/material-contact';

const profiles:Record<ImpactMaterial,{edge:number;light:number;chip:number;spread:number}>={
  iron:{edge:0xe89349,light:0xfff0b2,chip:0xe4c5a6,spread:1.04},
  bone:{edge:0xc2a082,light:0xffebc7,chip:0xd9c4a4,spread:.88},
  flesh:{edge:0xca5c4c,light:0xffc88e,chip:0xa74c41,spread:.79},
  slime:{edge:0x65b079,light:0xb8ed89,chip:0x72aa60,spread:.61},
  arcane:{edge:0x847dc1,light:0xdbccfa,chip:0xa599e6,spread:.84},
};
const gestureProfiles:Record<ImpactGesture,{life:number;sharp:number;chips:number;vx:number;vy:number;fall:number}>={
  cut:{life:10,sharp:3,chips:3,vx:.66,vy:.82,fall:9},
  crush:{life:16,sharp:4,chips:8,vx:.91,vy:1.44,fall:23},
  pierce:{life:9,sharp:3,chips:4,vx:1.13,vy:.38,fall:8},
  pulse:{life:14,sharp:4,chips:5,vx:.83,vy:1.10,fall:3},
};
const noise=(seed:number)=>{const a=Math.imul(seed^0x9e3779b9,0x45d9f3b);return ((a^(a>>>13))>>>8)/0xffffff};
type Graphics=Phaser.GameObjects.Graphics;

export function drawMaterialImpacts(g:Graphics,events:readonly MaterialImpact[],tick:number,px:number,py:number,reduced:boolean){
  for(const e of events){
    const age=tick-e.born,gesture=e.gesture??'cut',p=gestureProfiles[gesture];
    if(age<0||age>=Math.min(p.life,IMPACT_LIFE)||Math.abs(e.x-px)>720||Math.abs(e.y-py)>480)continue;
    const {edge,light,chip,spread}=profiles[e.material],x=Math.round(e.x),y=Math.round(e.y),d=e.face;
    const q=age/p.life,w=e.weight;
    if(age<p.sharp){
      const size=(1-age*.14)*w,alpha=reduced?.58:.90-age*.14;
      if(reduced)g.fillStyle(light,alpha).fillRect(x-2,y-1,4,3);
      else if(gesture==='crush'){
        // Broad, chipped compression at the point of contact, then a short heavy spray.
        g.fillStyle(edge,alpha*.8).fillTriangle(x-d*4*size,y,x+d*13*size,y-11*size,x+d*5*size,y)
          .fillTriangle(x-d*4*size,y,x+d*13*size,y+9*size,x+d*5*size,y);
        g.fillStyle(light,alpha).fillRect(x-2,y-2,4,4);
      }else if(gesture==='pierce'){
        g.fillStyle(edge,alpha*.75).fillTriangle(x-d*6*size,y,x+d*15*size,y-2*size,x+d*17*size,y+2*size);
        g.fillStyle(light,alpha).fillRect(x-2,y,4,1);
      }else if(gesture==='pulse'){
        g.lineStyle(1,light,alpha*.66).strokeCircle(x,y,(4+age*2.7)*w);
        g.fillStyle(edge,alpha*.79).fillRect(x-2,y-2,4,4);
      }else{
        // A slim diagonal glint rather than the same two-pronged star on every blade.
        g.fillStyle(edge,alpha*.72).fillTriangle(x-d*6*size,y+6*size,x+d*8*size,y-7*size,x+d*4*size,y+1*size);
        g.fillStyle(light,alpha).fillRect(x-1,y-1,2,2);
      }
    }
    if(reduced)continue;
    for(let i=0;i<p.chips;i++){
      const n=noise(e.seed+i*91),m=noise(e.seed+i*27+513);
      const dir=gesture==='pulse'&&i%2===0?-d:d;
      const ox=dir*(3+(7+i*2.7+12*n)*q*w*spread*p.vx);
      const oy=(m-.64)*(9+q*34)*w*p.vy+q*q*p.fall;
      const sx=Math.round(x+ox),sy=Math.round(y+oy),alpha=(1-q)*(i<3?.84:.68);
      if(e.material==='iron'&&i<4){
        const tail=(5+5*n)*(1-q*.65)*w*(gesture==='cut'?.55:1);
        g.lineStyle(i===0&&gesture==='crush'?2:1,edge,alpha).lineBetween(sx-dir*tail,sy+(oy<0?tail*.62:-tail*.38),sx,sy)
          .fillStyle(light,alpha).fillRect(sx,sy,2,i===0?2:1);
      }else if(e.material==='arcane'||gesture==='pulse'){
        g.fillStyle(i%2?edge:light,alpha).fillTriangle(sx-2,sy,sx,sy-3,sx+2,sy)
          .fillTriangle(sx-2,sy,sx+2,sy,sx,sy+3);
      }else{
        const r=(gesture==='crush'&&i%3===0?3:2) - Math.floor(q*1.6);
        g.fillStyle(i===0?light:chip,alpha).fillRect(sx,sy,r,r);
      }
    }
  }
}
