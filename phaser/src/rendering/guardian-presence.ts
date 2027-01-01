import type Phaser from 'phaser';
import type {GuardFamily} from '../animations/guardian-performance';
import type {GuardianPresenceFrame} from '../animations/guardian-presence';
type Graphics=Phaser.GameObjects.Graphics;
const palette:Record<GuardFamily,number>={
  ogre:0xc89971,golem:0xb8ab94,spider:0xb3ba94,ghost:0xa0c9d7,
  knight:0xccaa9c,mage:0xbda2d6,dragon:0xe9a46c,king:0xb2d9dc,
};

export function drawGuardianPresence(g:Graphics,f:GuardianPresenceFrame,family:GuardFamily,
  x:number,feet:number,width:number,height:number,phase:number,opacity:number){
  const color=family==='dragon'&&phase===3?0xa9d9ee:palette[family];
  if(f.landing>.01&&f.energy>.08){
    const t=1-f.landing,ease=Math.sqrt(t),life=f.landing*f.landing*f.energy;
    // The points move apart just around the planted silhouette, at the exact
    // contacted surface. They are not long lines that read as a shockwave.
    for(const dir of [-1,1])for(let i=0;i<3;i++){
      const px=Math.round(f.contactX+dir*(width*(.23+i*.08)+ease*(9+i*5)));
      const py=Math.round(f.contactY-2-Math.sin(Math.PI*t)*(4+i*3));
      const a=life*(.63-i*.115)*opacity;
      if(family==='golem'||family==='dragon'){
        g.fillStyle(color,a).fillTriangle(px,py,px+dir*4,py-2-i,px+dir*5,py+1);
      }else if(family==='knight'){
        g.lineStyle(1,color,a).lineBetween(px,py,px+dir*(5+i),py-1-i);
      }else if(family==='king'||family==='mage'||family==='ghost'){
        g.lineStyle(1,color,a).lineBetween(px-2,py,px+2,py).lineBetween(px,py-2,px,py+2);
      }else{
        g.fillStyle(color,a).fillRect(px,py,3+i%2,1+i%2);
      }
    }
  }
  if(f.fade>.06||f.wake>.035){
    const fade=f.fade,face=f.heading,color2=family==='ghost'?0xd6eced:color;
    for(let i=0;i<4;i++){
      const rx=Math.round(x-face*(width*(.33+i*.10)+6*i*fade));
      const ry=Math.round(feet-height*(.39+i*.10)-12*i*fade);
      const a=(fade*.26+f.wake*.32)*(1-i*.15);
      // The motion accents stay on the outline. They never imply a projectile
      // or keep a ghost after the teleport frame is fully transparent.
      g.fillStyle(color2,a*opacity).fillRect(rx,ry,3+i,1);
      if(fade>.22)g.fillStyle(color,fade*.16*opacity).fillRect(rx+face*4,ry+3,2,2);
    }
  }
}
