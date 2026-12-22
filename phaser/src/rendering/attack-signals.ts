import type Phaser from 'phaser';
import type {AttackTell} from '../enemies/tells';

type Graphics=Phaser.GameObjects.Graphics;
type Kind=AttackTell['kind'];
const hues:Record<Kind,number>={strike:0xffd192,shot:0xffdd8b,dive:0xffac90,leap:0xf9b586,
  slam:0xff9979,charge:0xffa284,spell:0xc2b0ff,heal:0x9de5b8,drop:0xffb7a3};

export function drawAttackSignal(g:Graphics,t:AttackTell,footX:number,headY:number,reduced:boolean){
  const x=Math.round(footX),y=Math.round(headY-25),c=hues[t.kind],f=t.face>=0?1:-1;
  const p=Math.max(0,Math.min(1,t.progress));
  if(t.phase==='recover'){
    // A very small retreating notch: no bright threat indicator once the hit is over.
    g.fillStyle(0x171421,.9).fillRect(x-8,y-2,16,5)
      .fillStyle(0xa6c9c1,.50).fillRect(x-5,y,Math.max(1,Math.floor(10*(1-p))),1);
    return;
  }
  g.fillStyle(0x171421,.95).fillRoundedRect(x-11,y-9,22,18,3);
  g.lineStyle(t.phase==='active'?2:1,c,t.phase==='active'?.92:.72).strokeRoundedRect(x-11,y-9,22,18,3);
  g.lineStyle(1,c,1);
  switch(t.kind){
    case 'heal': g.lineBetween(x-4,y,x+4,y).lineBetween(x,y-4,x,y+4);break;
    case 'spell': g.lineBetween(x,y-5,x+5,y).lineBetween(x+5,y,x,y+5).lineBetween(x,y+5,x-5,y).lineBetween(x-5,y,x,y-5);break;
    case 'dive': case 'drop':
      g.lineBetween(x,y-4,x,y+3).lineBetween(x-4,y,x,y+4).lineBetween(x,y+4,x+4,y);break;
    case 'leap':
      g.lineBetween(x-5,y+4,x,y-4).lineBetween(x,y-4,x+5,y+4);break;
    case 'slam':
      g.lineBetween(x,y-5,x,y+1).lineBetween(x-6,y+4,x+6,y+4).lineBetween(x-6,y+4,x-8,y+1).lineBetween(x+6,y+4,x+8,y+1);break;
    case 'shot':
      g.strokeCircle(x,y,4).lineBetween(x-6,y,x-3,y).lineBetween(x+3,y,x+6,y);break;
    case 'charge':
      for(let j=-1;j<=1;j++){
        const a=x+j*4;
        g.lineBetween(a-2*f,y-4,a+f,y).lineBetween(a+f,y,a-2*f,y+4);
      }break;
    default:
      g.lineBetween(x-4*f,y+4,x+5*f,y-4).lineBetween(x-5*f,y+1,x-1*f,y+5);
  }
  if(t.phase==='prepare'){
    g.fillStyle(c,.27).fillRect(x-7,y+6,14,1).fillStyle(c).fillRect(x-7,y+6,Math.max(1,Math.round(p*14)),1);
    // Short direction cue, not a range or hitbox. Stays readable once aim locks.
    if(t.aimX!==undefined&&t.aimY!==undefined){
      const startY=headY+12,dx=t.aimX-x,dy=t.aimY-startY,d=Math.hypot(dx,dy);
      if(d>22){
        const ax=dx/d,ay=dy/d;
        for(const [a,b] of [[15,19],[22,27],[30,35]]){
          g.lineStyle(1,c,.45+.25*t.intensity)
            .lineBetween(Math.round(x+ax*a),Math.round(startY+ay*a),Math.round(x+ax*b),Math.round(startY+ay*b));
        }
      }
    }
  }else if(!reduced){
    g.fillStyle(c,.45*(1-p)).fillRect(x-13,y-12,3,1).fillRect(x+10,y-12,3,1);
  }
}
