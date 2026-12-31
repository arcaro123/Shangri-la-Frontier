import type Phaser from 'phaser';
import type {BossBodyPose} from '../animations/boss-body';
import type {Director} from '../bosses/director';
import type {OgreController} from '../bosses/ogre';
import {drawGuardianPerformance} from './guardian-performance';

export function bossMotionEffects(g:Phaser.GameObjects.Graphics,s:BossBodyPose,b:Director|OgreController,x:number,feet:number,phase:number){
  drawGuardianPerformance(g,b,x,feet,phase);
  const e=b.e,king=e.spec.sheet==='king',dragon=e.spec.sheet==='dragon';
  const face=e.face<0?-1:1,body=feet-e.h/2;
  const hue=king?(phase===3?0xa2eaff:0xd9a5df):dragon?(phase===3?0xa4e4ff:0xf9aa68):0xb7a090;
  if(s.step>.16&&!king&&b.tele<=0){
    // Dust stays behind planted feet; nothing is added to the arena.
    for(let i=0;i<4;i++){
      const d=(1-s.step)*(13+i*5),px=x-face*(13+d+i*8);
      g.fillStyle(hue,s.step*(.16-i*.027)).fillRect(Math.round(px),Math.round(feet-3-d*.35-i),3+i,2);
    }
  }
  if(s.trail>.06){
    const speed=Math.hypot(e.vx,e.vy)||1,ux=e.vx/speed,uy=e.vy/speed;
    for(let i=0;i<(king?5:3);i++){
      const offset=(i-2)*7,t=(16+i*7)*(king?1.25:.85)*s.trail;
      const cx=x-ux*t+uy*offset,cy=body-uy*t-ux*offset;
      g.lineStyle(i%2+1,hue,s.trail*(.27-i*.028))
        .lineBetween(cx,cy,cx-ux*(15+i*4),cy-uy*(15+i*4));
    }
  }
  if(s.impact>0){
    const t=1-s.impact,q=Math.sqrt(t),w=38+q*(dragon?105:82);
    g.lineStyle(2,hue,s.impact*.63).strokeEllipse(x,feet-2,w,6+q*8)
      .lineStyle(1,hue,s.impact*.31).strokeEllipse(x,feet-3,w*1.41,12+q*8);
    for(let i=0;i<9;i++){
      const v=(i-4)/4,h=(5+((i*7)%13))*Math.sin(t*Math.PI);
      g.fillStyle(hue,s.impact*.69).fillRect(Math.round(x+v*w*.57),Math.round(feet-3-h),2,2);
    }
  }
  if('motion' in b&&b.motion?.kind==='strike'&&b.swing>0&&dragon){
    const q=Math.min(1,(b.time-b.motion.start)/.18),arc=b.motion.accent%2?1:-1;
    const hx=x+face*(45+q*50),hy=body-arc*(9+q*9);
    // Three angular claw streaks hug the moving arm, rather than a flat
    // rectangle pasted across the enemy. Active only once the blow starts.
    for(let i=0;i<3;i++){
      const d=(i-1)*7;
      g.lineStyle(2,hue,(1-q)*.8).beginPath().moveTo(hx-face*32,hy-arc*12+d)
       .lineTo(hx+face*7,hy+d).lineTo(hx+face*29,hy+arc*12+d).strokePath();
    }
  }
}
