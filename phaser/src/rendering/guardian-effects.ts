import {silkThreadEffect} from './silk-thread-effect';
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
  if(h.thread){
    silkThreadEffect(g,h.thread,h.delay??0,h.maxDelay??1,h.life,reduced);
    return;
  }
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
  if(!benchmark&&h.visual==='demolition'){
    const bottom=y+height,left=Math.max(0,h.delay??0),charging=left>0;
    const strength=charging?1-left/(h.maxDelay??left):Math.max(0,h.life/.37);
    // Fissures, not a countdown or directional marker. The opposite
    // flank keeps the original unbroken floor.
    const n=Math.max(2,Math.ceil(w/29));
    g.fillStyle(0x17141c,charging?.20+.15*strength:.46).fillRect(x,bottom-10,w,10);
    for(let i=0;i<n;i++){
      const l=x+i*w/n,r=x+(i+1)*w/n,m=(l+r)/2;
      const lift=charging?6+11*strength:height*(i%2?.79:.96);
      g.lineStyle(charging?2:3,color,charging?.48+.40*strength:.94)
        .lineBetween(l,bottom-3,m-5,bottom-lift*.45)
        .lineBetween(m-5,bottom-lift*.45,m+1,bottom-lift)
        .lineBetween(m+1,bottom-lift,m+6,bottom-lift*.31)
        .lineBetween(m+6,bottom-lift*.31,r,bottom-3);
      if(!charging){
        g.fillStyle(color,reduced?.22:.37).fillTriangle(l,bottom,m+1,bottom-lift,r,bottom);
        g.fillStyle(0xffd0a6,.67).fillTriangle(m-3,bottom,m+1,bottom-lift,m+5,bottom);
      }
    }
    return;
  }
  if(!benchmark&&(h.visual==='shield-east'||h.visual==='shield-west')){
    const face=h.visual==='shield-east'?1:-1,near=face>0?x:x+w,foot=y+height;
    const t=Math.max(0,Math.min(1,h.life/.5));
    // The impact reads as a moving shield and displaced dust, not a fully
    // exposed collision rectangle. It does not cover either combatant.
    const tip=near+face*w*.79;
    for(let i=0;i<3;i++){
      const high=y+height*(.18+i*.22),span=w*(.28+i*.11);
      g.lineStyle(i===1?2:1,color,(.27+.38*t)*(1-i*.14))
        .lineBetween(tip-face*span,high+5,tip-face*w*.16,high+2)
        .lineBetween(tip-face*w*.16,high+2,tip,high+9);
      if(!reduced)g.fillStyle(0xdac0a6,.22*t).fillEllipse(near+face*(12+i*11),foot-3+i%2,16-i*3,3);
    }
    return;
  }
  if(!benchmark&&drawSignature(g,h,x,y,w,height,color,reduced))return;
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

/** Keep warnings aligned to the actual collision, with a silhouette for
 * each material so colour is never the only way to distinguish a move. */
function drawSignature(g:Graphics,h:Hazard,x:number,y:number,w:number,height:number,color:number,reduced:boolean){
  const fx=h.visual;
  if(fx!=='fault'&&fx!=='silk'&&fx!=='echo'&&fx!=='rune'&&
    fx!=='edict'&&fx!=='clawfall'&&fx!=='hook-sweep'&&fx!=='shards'&&fx!=='blade')return false;
  const warning=(h.delay??0)>0,bottom=y+height,mid=x+w/2;
  const q=warning?Math.max(0,Math.min(1,1-h.delay!/(h.maxDelay??h.delay!))):1;
  g.fillStyle(color,warning?.085:.19).fillRect(x,y,w,height);
  g.lineStyle(1,color,warning?.50:.8).strokeRect(x,y,w,height);
  if(warning){
    g.fillStyle(color,.84).fillRect(x,bottom-2,Math.max(2,q*w),2);
    g.lineStyle(2,color,.94).lineBetween(x,bottom-8,x,bottom).lineBetween(x+w,bottom-8,x+w,bottom);
  }
  g.lineStyle(warning?1:2,color,warning?.78:.95);
  if(fx==='silk'){
    for(let i=1;i<=3;i++)g.strokeEllipse(mid,bottom-height*.48,w*i*.26,height*i*.28);
    for(const d of [-1,1])g.lineBetween(mid,bottom-height*.48,mid+d*w*.43,y+3);
  }else if(fx==='rune'||fx==='edict'){
    for(let i=0,n=Math.min(25,Math.max(1,Math.floor(w/30)));i<n;i++){
      const cx=x+(i+.5)*w/n,cy=y+height/2,r=Math.min(9,w/4,height/3);
      if(fx==='edict')g.lineBetween(cx-r,cy-r,cx+r,cy-r).lineBetween(cx-r,cy-r,cx-r*.55,cy+r)
        .lineBetween(cx+r,cy-r,cx+r*.55,cy+r).lineBetween(cx-r*.55,cy+r,cx+r*.55,cy+r);
      else g.strokeTriangle(cx-r,cy+r,cx,cy-r,cx+r,cy+r).lineBetween(cx-r,cy,cx+r,cy);
    }
    if(!warning&&fx==='rune')g.fillStyle(0xf6d8ff,.87).fillRect(x,y+height/2-2,w,4);
  }else if(fx==='echo'||fx==='hook-sweep'){
    for(let i=1;i<=3;i++)g.strokeEllipse(mid,y+height*.55,w*(.26+i*.17),height*(.26+i*.18));
    if(!warning)g.lineStyle(2,0xf5ebff,.85).lineBetween(x+5,bottom-7,x+w-5,y+5);
  }else if(fx==='blade'){
    g.lineStyle(3,0xe3efff,.95).lineBetween(x+w*.14,bottom-5,x+w*.82,y+6);
    g.strokeTriangle(x+w*.14,bottom-5,x+w*.56,y+height*.19,x+w*.82,y+6);
  }else if(fx==='shards'){
    for(let i=1;i<=3;i++){
      const cx=x+w*i/4,origin=y+height*(warning?.11:reduced?.35:.18+.55*(1-Math.min(1,h.life/.27)));
      g.lineBetween(cx,origin,cx,origin+18).strokeTriangle(cx-5,origin+17,cx+5,origin+17,cx,origin+27);
    }
  }else{
    for(let i=0;i<4;i++){
      const cx=x+w*(i+.5)/4,dx=w/12,top=bottom-height*(i%2?.59:.84);
      if(!warning)g.fillStyle(color,.43).fillTriangle(cx-dx,bottom,cx,top,cx+dx,bottom);
      g.strokeTriangle(cx-dx,bottom-2,cx,top,cx+dx,bottom-2);
    }
  }
  return true;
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
