import type Phaser from 'phaser';
import type {Director} from '../bosses/director';
import type {OgreController} from '../bosses/ogre';
import {guardFamily,guardIntent,releaseProgress,windupProgress,type GuardFamily} from '../animations/guardian-performance';

type G=Phaser.GameObjects.Graphics;
const material:Record<GuardFamily,readonly [accent:number,core:number]>={
  ogre:[0xcc9961,0xf4d9a1],golem:[0xbba48d,0xeee1c9],spider:[0xb0c691,0xeaf0d6],
  ghost:[0x8ecbe2,0xe1f8ff],knight:[0xc78a90,0xffd8c8],mage:[0xb2a0d8,0xe9dcfb],
  dragon:[0xe99258,0xffe6b7],king:[0x85d4d9,0xdaf8f5]
};

function facet(g:G,x:number,y:number,w:number,h:number,c:number,alpha:number){
  g.fillStyle(c,alpha).fillTriangle(x,y-h,x+w,y,x-w,y).fillTriangle(x,y+h,x+w,y,x-w,y);
}
function fork(g:G,x:number,y:number,face:number,w:number,h:number,color:number,alpha:number){
  g.lineStyle(1,color,alpha).beginPath().moveTo(x,y-h).lineTo(x+face*w,y).lineTo(x,y+h).strokePath();
}

/** Attached, quiet effects show what the guardian is doing, not where damage
 * lands. Existing authoritative tells and unique deck strike drawings remain. */
export function drawGuardianPerformance(g:G,b:Director|OgreController,x:number,feet:number,phase:number){
  const family=guardFamily('kind' in b?b.kind:'CapitaBoss');
  if(!family)return;
  const {e,time,tele,tell,action,actionAt}=b,intent=guardIntent(action);
  const major=family==='dragon'||family==='king';
  if(e.dead||!intent||('phaseChange' in b&&b.phaseChange>0)||('alpha' in b&&b.alpha<88))return;
  let [c,hot]=material[family];
  if(family==='dragon'&&phase===3){c=0x8ecff0;hot=0xdaf8ff;}
  const face=e.face<0?-1:1,body=feet-e.h*.54,forward=x+face*(e.w*.43+4);
  const q=windupProgress(tele,tell);
  const beat='motion' in b?b.motion:undefined;
  const t=tele>0?undefined:major
    ?beat&&['breath','strike','impact','cast'].includes(beat.kind)?releaseProgress(time-beat.start,beat.duration):undefined
    :releaseProgress(time-actionAt,.50);
  if(q<.13&&t===undefined)return;
  const live=t!==undefined;
  const quietAlpha=live?Math.pow(1-t,1.9):q;
  switch(family){
    case 'spider':{
      if(intent==='web'){
        // Three braided silk threads tighten between abdomen and spinnerets.
        for(let i=0;i<3;i++){
          const d=(i-1)*7,span=live?12+28*t:11+14*q,y=body+d*.65;
          const sx=forward+face*(live?10*t:0),ex=sx+face*span;
          g.lineStyle(1,c,quietAlpha*.47).beginPath().moveTo(sx,y)
            .lineTo(sx+face*span*.44,y+d*.72-3)
            .lineTo(ex,y+d*1.3).strokePath();
          if(live)facet(g,ex,y+d*1.3,1.4,1.4,hot,quietAlpha*.78);
        }
      }else if(intent==='leap'&&!live&&e.ground){
        // Four taut toe points stay planted; the landing hazard stays separate.
        for(const d of [-1,1])for(let i=0;i<2;i++){
          const sx=x+d*(e.w*.42+i*8),py=feet-2-i*3;
          g.lineStyle(1,c,q*.72).lineBetween(sx,py,sx+d*(4+q*7),py-4-i);
        }
      }else if(intent==='call'){
        for(const d of [-1,1])for(let i=0;i<3;i++){
          const px=x+d*(e.w*.35+i*8),py=body+11+i*5-(live?t*13:4*q);
          facet(g,px,py,1+i%2,3,c,quietAlpha*.55);
        }
      }
      break;
    }
    case 'ghost':
    case 'mage':{
      const px=family==='ghost'?x+face*e.w*.52:forward;
      if(intent==='rush'){
        if(!live)for(let i=0;i<3;i++)fork(g,px-face*(7+i*10),body+i*3-5,face,8+q*4,5,c,q*(.62-i*.12));
        else for(let i=0;i<3;i++)g.lineStyle(1,c,quietAlpha*(.54-i*.09))
          .lineBetween(x-face*(e.w*.45+11*i),body+6*i-6,x-face*(e.w*.78+16*i),body+7*i-6);
      }else{
        const radius=(live?12+t*22:17-8*q),py=body-9;
        if(family==='mage'){
          // One stamped, angular sigil. In release it splits up, not into a bloom.
          const h=radius*.82;
          g.lineStyle(1,c,quietAlpha*.70).strokeTriangle(px,py-h,px-radius,py+h*.55,px+radius,py+h*.55);
          g.lineStyle(1,c,quietAlpha*.41).strokeTriangle(px,py+h,px-radius,py-h*.55,px+radius,py-h*.55);
        }else{
          for(let i=0;i<2;i++)g.lineStyle(1,c,quietAlpha*(.64-i*.18))
            .strokeEllipse(px,py,(radius+i*7)*2,(radius+i*7)*1.23);
        }
        if(live)for(const d of [-1,1])facet(g,px+d*(8+20*t),py-(5+13*t),2,3,hot,quietAlpha*.76);
      }
      break;
    }
    case 'knight':{
      const py=body+(intent==='rush'?4:-6);
      if(!live){
        if(intent==='rush'){
          for(let i=0;i<3;i++)fork(g,forward+face*i*4,py+i*3-7,face,7+i*2,9-i,c,q*(.58-i*.12));
        }else{
          // Tip glint: an off-axis brace gives the sharpened edge a direction.
          const tip=forward+face*(7+5*q);
          g.lineStyle(1,hot,q*.72).lineBetween(tip-face*7,py+5,tip+face*4,py-6)
            .lineBetween(tip-face*4,py-6,tip+face*3,py+1);
        }
      }else if(intent==='rush'&&Math.abs(e.vx)>180){
        for(let i=0;i<3;i++)g.lineStyle(2-i%2,c,quietAlpha*(.56-i*.11))
          .lineBetween(x-face*(e.w*.46+6),py+i*8-6,x-face*(e.w*.77+i*10),py+i*8-6);
      }else if(intent==='heavy'&&b.swing>0){
        const edge=forward+face*(10+25*t);
        g.fillStyle(c,quietAlpha*.62).fillTriangle(forward,py-11,edge+face*6,py+6,forward+face*6,py+13);
        g.lineStyle(1,hot,quietAlpha*.85).lineBetween(forward,py-11,edge+face*6,py+6);
      }
      break;
    }
    case 'ogre':
    case 'golem':{
      if(!e.ground)return;
      const foot=x-face*(e.w*.36+5);
      for(let i=0;i<5;i++){
        const d=(i-2)*5;const px=foot+d*(live?1+t*1.8:1);
        const py=feet-2-(live?(5+i%3*3)*Math.sin(t*Math.PI):0);
        const a=quietAlpha*(.62-i*.061);
        if(family==='golem')g.fillStyle(i%2?c:hot,a).fillTriangle(px,py,px+3,py-5+i%3,px+6,py+1);
        else g.fillStyle(c,a).fillRect(px,py-1-i%2,4+i%3,1+i%2);
      }
      break;
    }
    case 'dragon':{
      // The muzzle remains an exact socket in boss-contact-effects. Exhaust
      // follows the shoulder in the opposite direction and never marks a hitbox.
      if(intent!=='cast'&&intent!=='leap')return;
      for(let i=0;i<4;i++){
        const nx=x-face*(e.w*.45+i*7+(live?18*t:0)),ny=body-(i%3)*7-(live?18*t:q*4);
        g.fillStyle(i===1?hot:c,quietAlpha*(.57-i*.09)).fillRect(nx,ny,i%2?3:2,2);
      }
      break;
    }
    case 'king':{
      if(intent!=='cast'&&intent!=='leap')return;
      const py=body-14;
      for(const d of [-1,1])for(let i=0;i<2;i++){
        const nx=x+d*(e.w*.50+13+i*11+(live?t*17:0));
        const ny=py+i*11+(live?t*(i?-6:17):0);
        facet(g,nx,ny,2+i,4-i,i===0?hot:c,quietAlpha*(.7-i*.16));
      }
      break;
    }
  }
}
