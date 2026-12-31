import type Phaser from 'phaser';
import type {Director} from '../bosses/director';
import type {Hazard} from '../world/arena';
import type {GuardianFrame} from '../animations/guardian-layer';

type Graphics=Phaser.GameObjects.Graphics;
export function rgb(color:number[]|undefined,fallback:number){
  return color?(color[0]<<16)|(color[1]<<8)|color[2]:fallback;
}

export function hazardEffect(g:Graphics,h:Hazard,benchmark=false,reduced=false){
  const {x,y,w,h:height}=h.box(),color=rgb(h.color,0xffc878);
  if(h.visual==='chest-curse'){
    const floor=y+height,warning=(h.delay??0)>0;
    const q=warning?1-(h.delay??0)/(h.maxDelay??.90):Math.max(0,h.life/.23);
    const mid=x+w/2;
    if(warning){
      // Ground marks match the danger width. No reliance on flashing or colour alone.
      g.fillStyle(color,.10+.13*q).fillRect(x,floor-12,w,12)
        .lineStyle(2,color,.85).lineBetween(x,floor-3,x+w,floor-3)
        .lineBetween(x,floor-17,x,floor-2).lineBetween(x+w,floor-17,x+w,floor-2);
      for(let dx=7;dx<w-5;dx+=12)g.lineBetween(x+dx,floor-7,x+dx+3,floor-11);
      g.fillStyle(0xffe6ff,.96).fillRect(x,floor-23,Math.max(1,w*q),2);
    }else{
      g.fillStyle(color,.18+.18*q).fillRect(x,y,w,height)
        .fillStyle(color,.65+.29*q).fillTriangle(x,floor,mid,y,x+w,floor);
      g.fillStyle(0xffe3ff,.5+.4*q).fillTriangle(mid-w*.25,floor,mid+w*.05,y+6,mid+w*.28,floor);
      g.lineStyle(2,0xeca6ff,.8).lineBetween(x,floor-3,x+w,floor-3);
    }
    return;
  }
  if(h.delay&&h.delay>0){
    if(!benchmark)return; // The neutral enemy icon replaces pre-attack target overlays.
    const duration=h.maxDelay??h.delay;
    if(duration<=.2)return;
    const q=1-h.delay/duration,bar=6+14*q;
    g.lineStyle(2,color,.4+.4*q).strokeRect(x,y,w,height)
      .fillStyle(color,.35).fillRect(x+2,y+height-bar,w-4,bar);
    return;
  }
  if(!benchmark&&h.visual){
    const fx=h.visual;
    if(fx==='claw-east'||fx==='claw-west'){
      const d=fx==='claw-east'?1:-1,near=x+(d>0?0:w),far=near+d*w;
      const life=Math.min(1,h.life/.18);
      const q=reduced?1:Math.min(1,(1-life)*3+.40);
      for(let i=0;i<3;i++){
        const py=y+height*.28+i*height*.22,reach=w*q;
        g.fillStyle(color,.20+.48*life).fillTriangle(near,py+4,near+d*reach*.60,py-13,near+d*reach,py)
          .fillStyle(0xffe6bf,.48+.4*life).fillTriangle(near+d*reach*.23,py+1,near+d*reach*.67,py-8,near+d*reach,py);
      }
      g.lineStyle(1,color,.34).lineBetween(far,y+height*.31,far,y+height*.72);
    }else{
      const px=x+w/2,foot=y+height,depth=fx==='royal'?.28:fx==='crystal'?.25:.30;
      const remain=Math.min(1,h.life/depth);
      const hot=reduced?.7:.47+.43*remain;
      g.fillStyle(color,.25).fillRect(x,y,w,height);
      g.fillStyle(color,hot).fillTriangle(x,foot,px-w*.09,y,px+w*.22,foot)
        .fillTriangle(px-w*.18,foot,px+w*.16,y+height*.08,x+w,foot);
      g.fillStyle(0xffeee0,hot*.77).fillTriangle(px-w*.12,foot,px+w*.035,y,px+w*.17,foot);
      g.fillStyle(color,.69).fillRect(x,foot-5,w,5);
    }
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
  if(s.warning<=0||(!benchmark&&s.phase!==b.phase()))return;
  if(!benchmark){
    if(b.pace)drawFormation(g,b);
    return;
  }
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


/** Floor warning is anchored to the same centre/half-width used by damage.
 * Keep the whole sprite visible above it and avoid flashing in all modes. */
function drawFormation(g:Graphics,b:Director){
  const s=b.special,y=b.floor,w=s.width,c=s.color;
  const q=Math.max(0,Math.min(1,1-s.warning/Math.max(.001,s.pulse||s.tell)));
  for(const x of s.zones){
    const l=x-w,r=x+w;
    g.fillStyle(0x17121c,.9).fillRect(l,y-9,w*2,9);
    g.fillStyle(c,.8).fillRect(l,y-3,w*2,3);
    if(q>0)g.fillStyle(0xffe6c1,.87).fillRect(l,y-5,Math.round(w*2*q),2);
    g.lineStyle(2,c,.94).lineBetween(l,y-4,l,y-17).lineBetween(r,y-4,r,y-17);
    g.lineStyle(1,c,.9);
    if(s.shape==='pillars')g.strokeTriangle(x-6,y-9,x,y-24,x+6,y-9);
    else if(s.shape==='web')g.lineBetween(x-7,y-14,x+7,y-14)
      .lineBetween(x-5,y-19,x+5,y-9).lineBetween(x+5,y-19,x-5,y-9);
    else if(s.shape==='orbit')g.strokeEllipse(x,y-15,15,9);
    else if(s.shape==='echo')g.beginPath().arc(x,y-8,8,Math.PI,0).strokePath()
      .beginPath().arc(x,y-8,13,Math.PI,0).strokePath();
    else g.lineBetween(x-7,y-16,x,y-9).lineBetween(x,y-9,x+7,y-16);
  }
}
