import type Phaser from 'phaser';
import type {Shot} from '../combat/projectiles';
import type {Director} from '../bosses/director';
import type {BossSocket,XY} from '../animations/boss-rig';
import {rotateBossPoint} from '../animations/boss-render-motion';

const color=(r:number,g:number,b:number)=>(r<<16)|(g<<8)|b;
export function bossContactEffects(g:Phaser.GameObjects.Graphics,b:Director,sockets:Record<BossSocket,XY>,
  x:number,y:number,face:number,reduced:boolean,angle=0){
  const at=(s:BossSocket):XY=>{
    const [u,v]=rotateBossPoint(sockets[s],face,angle);
    return [x+u,y+v];
  };
  const dragon=b.kind==='DragonBoss',beat=b.motion;
  const t=beat?Math.max(0,(b.time-beat.start)/beat.duration):1;
  const breath=dragon&&b.action==='breath',spell=!dragon&&(b.action==='aimed'||b.action==='orbs');
  const release=breath&&beat?.kind==='breath'||spell&&beat?.kind==='cast';
  if((breath||spell)&&((b.tele>0&&b.tele<.34)||(release&&t<.67))){
    const [px,py]=at(dragon?'mouth':'hand');
    const tint=dragon?(b.phase()===3?0x78cdff:0xff9a47):0xf876c4;
    const strength=release?Math.max(0,1-t*1.48):1-b.tele/.34;
    const radius=2+strength*(release?11:7);
    g.fillStyle(tint,.24).fillCircle(px,py,radius+4)
      .fillStyle(tint,.85).fillCircle(px,py,radius)
      .fillStyle(0xffefd6,.97).fillCircle(px,py,radius*.44);
    if(!reduced)for(let i=0;i<5;i++){
      const a=i*Math.PI*2/5+b.time*5,r=radius+6+strength*3;
      g.fillStyle(tint,strength*.76).fillRect(px+Math.cos(a)*r-1,py+Math.sin(a)*r-1,2,2);
    }
  }
  if(reduced||!beat||t>=1)return;
  if(dragon&&beat.kind==='strike'){
    const alt=beat.accent%2===1,[px,py]=at(alt?'farPaw':'paw');
    // Tapered, asymmetric crescent sectors open AHEAD of the swiping hand.
    const q=1-t,sign=alt?-1:1,cy=py+sign*(19+24*t),cx=px-face*15;
    for(let i=0;i<3;i++){
      const radius=60+i*10+12*t,from=-1.24+i*.16+1.15*t,arc=1.44-i*.13;
      const coords=(w:number,r:number):XY=>[cx+face*Math.cos(w)*r,cy+sign*Math.sin(w)*r];
      const points:Array<XY>=[];
      for(let j=0;j<=7;j++)points.push(coords(from+arc*j/7,radius));
      for(let j=7;j>=0;j--)points.push(coords(from+arc*j/7,radius-(4+i)*Math.sin(j*Math.PI/7)));
      g.fillStyle(i===1?0xffe6af:0xffa05a,q*.85).beginPath().moveTo(...points[0]);
      for(const pt of points.slice(1))g.lineTo(...pt);
      g.closePath().fillPath();
    }
  }
  if(!dragon&&beat.kind==='plunge'){
    const [px,py]=at('hand');
    const tint=0xdf82c6,n=Math.hypot(b.e.vx,b.e.vy)||1,dx=b.e.vx/n,dy=b.e.vy/n;
    for(let i=0;i<4;i++){
      const ox=(i-1.5)*15,lag=38+i*10;
      g.lineStyle(2,tint,.58-t*.35).lineBetween(px+ox,py-6,px+ox-dx*lag,py-dy*lag);
    }
  }
  if(!dragon&&beat.kind==='impact'){
    const py=b.floor-2,tint=color(231,154,190),span=20+140*t;
    for(const dir of [-1,1]){
      g.lineStyle(2,tint,.8*(1-t)).lineBetween(x+dir*7,py,x+dir*span,py);
      for(let i=1;i<=5;i++){
        const d=(i/5)*span,dy=Math.sin(t*Math.PI)*(5+i*4);
        g.fillStyle(i%2?tint:0xffe5cd,1-t).fillRect(x+dir*d,py-dy,2+i%2,2+i%3);
      }
    }
  }
}

export function bossProjectileEffect(g:Phaser.GameObjects.Graphics,s:Shot,tick:number,reduced:boolean){
  const n=Math.hypot(s.vx,s.vy)||1,dx=s.vx/n,dy=s.vy/n,r=s.w/2;
  const x=Math.round(s.x),y=Math.round(s.y),rgb=s.color??[255,160,90],tint=color(rgb[0],rgb[1],rgb[2]);
  const xy=(u:number,v:number):XY=>[x+dx*u-dy*v,y+dy*u+dx*v];
  g.fillStyle(tint,.21).fillCircle(x,y,r+5);
  if(s.bossFx==='breath'){
    const f=reduced?.5:(tick>>2)%4/3;
    if(!reduced){
      g.fillStyle(tint,.46).fillTriangle(...xy(-r*(2.5+f*.65),-2),...xy(2,-r+1),...xy(1,r-2));
      g.fillStyle(tint,.70).fillTriangle(...xy(-r*(1.9+f*.5),-5),...xy(r*.6,1),...xy(2,7));
    }
    g.fillStyle(tint).fillCircle(x,y,r*.84)
      .fillStyle(rgb[0]<170?0xbeedff:0xffdb83).fillCircle(...xy(r*.18,-r*.09),r*.62)
      .fillStyle(0xfff3e5).fillCircle(...xy(r*.39,-r*.14),r*.32);
  }else{
    const a=xy(r,0),b=xy(0,r*.64),c=xy(-r,0),d=xy(0,-r*.64);
    if(!reduced)g.lineStyle(2,tint,.68).lineBetween(...xy(-r*2.7,0),...c);
    g.fillStyle(tint).fillTriangle(...a,...b,...c).fillTriangle(...a,...c,...d)
      .fillStyle(0xffe1f7).fillTriangle(...a,...xy(0,r*.23),...xy(-r*.64,0))
      .fillStyle(0xfff3ff).fillRect(x-1,y-1,2,2);
  }
}
