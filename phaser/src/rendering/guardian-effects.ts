import type Phaser from 'phaser';
import type {Director} from '../bosses/director';
import type {Hazard} from '../world/arena';
import type {GuardianFrame} from '../animations/guardian-layer';

type Graphics=Phaser.GameObjects.Graphics;
export function rgb(color:number[]|undefined,fallback:number){
  return color?(color[0]<<16)|(color[1]<<8)|color[2]:fallback;
}

export function hazardEffect(g:Graphics,h:Hazard,benchmark=false){
  const {x,y,w,h:height}=h.box(),color=rgb(h.color,0xffc878);
  if(h.delay&&h.delay>0){
    if(!benchmark)return; // The neutral enemy icon replaces pre-attack target overlays.
    const duration=h.maxDelay??h.delay;
    if(duration<=.2)return;
    const q=1-h.delay/duration,bar=6+14*q;
    g.lineStyle(2,color,.4+.4*q).strokeRect(x,y,w,height)
      .fillStyle(color,.35).fillRect(x+2,y+height-bar,w-4,bar);
    return;
  }
  if(h.color){
    g.fillStyle(color,.88).fillRect(x,y,w,height)
      .fillStyle(0xffffff,.90).fillRect(x+w*.25,y,w*.5,height);
  }else{
    g.fillStyle(color,.28).fillRect(x,y,w,height).lineStyle(1,color).strokeRect(x,y,w,height);
  }
}

export function guardianEffects(g:Graphics,b:Director,frame:GuardianFrame,benchmark=false){
  const {e,special:s}=b;
  if(e.dead)return;
  if(b.major){
    const phase=frame.phase;
    const hue=(b.kind==='DragonBoss'?[0xf4b65b,0xff7252,0x92ceff]:[0xb0e6dd,0xf984a5,0x71d8ff])[phase-1];
    if(benchmark&&b.tele>0)g.lineStyle(2,hue).lineBetween(e.cx-20,e.y-7,e.cx+20,e.y-7);
    if(phase>=2&&(benchmark? /_(phase|windup|attack|attack_alt)$/: /_(phase|attack|attack_alt)$/).test(frame.pose.sheet)){
      for(let j=0;j<5+phase;j++){
        const theta=b.time*(1.8+phase*.3)+j*2*Math.PI/(5+phase);
        const r=29+phase*6+5*Math.sin(b.time*4+j);
        const x=e.cx+Math.cos(theta)*r,y=e.cy+Math.sin(theta)*r*.8;
        g.fillStyle(hue).fillTriangle(x,y-3,x+2,y,x-2,y).fillTriangle(x,y+3,x+2,y,x-2,y);
      }
    }
  }
  if(!benchmark||s.warning<=0)return;
  const w=s.width,c=s.color,y=b.floor;
  for(const x of s.zones){
    g.lineStyle(1,c).strokeRect(x-w,y-92,2*w,92)
      .lineStyle(3,c).lineBetween(x-w,y-2,x+w,y-2).lineStyle(2,c);
    if(s.shape==='cross'||s.shape==='duel'){
      g.lineBetween(x-w,y-18,x,y-6).lineBetween(x,y-6,x+w,y-18);
    }else if(s.shape==='web'||s.shape==='orbit'){
      g.strokeCircle(x,y-23,Math.min(w,18)).lineBetween(x-10,y-33,x+10,y-13);
    }else if(s.shape==='pillars'){
      g.strokeTriangle(x-9,y-4,x,y-48,x+9,y-4);
    }else{
      for(const r of [8,16,24])g.beginPath().arc(x,y-r-4,r,Math.PI,2*Math.PI).strokePath();
    }
    g.fillStyle(c).fillRect(x-w,y-97,Math.max(1,2*w*s.warning/s.pulse),2);
  }
}
