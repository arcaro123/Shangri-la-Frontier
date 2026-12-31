import type Phaser from 'phaser';
import type {AttackTell,TellKind} from '../enemies/tells';

type Style={ink:number;light:number;brace:number;lunge:number;compress:number;air:number};
const styles:Record<TellKind,Style>={
  strike:{ink:0xcc8050,light:0xffe6ae,brace:2.5,lunge:1.75,compress:.025,air:0},
  shot:{ink:0xbd8d56,light:0xffe4ad,brace:1.5,lunge:1.25,compress:.018,air:0},
  dive:{ink:0xa278a5,light:0xf7d5ff,brace:1.5,lunge:1.75,compress:.025,air:2.5},
  leap:{ink:0x79a873,light:0xdcf6ac,brace:1,lunge:1,compress:.055,air:0},
  slam:{ink:0xcb7d4d,light:0xffdba0,brace:1,lunge:1,compress:.035,air:0},
  charge:{ink:0xc27251,light:0xffd2a3,brace:3,lunge:1.5,compress:.025,air:0},
  spell:{ink:0x976acb,light:0xeadaff,brace:1,lunge:1,compress:.02,air:0},
  heal:{ink:0x5aae92,light:0xd9ffe9,brace:0,lunge:0,compress:.012,air:0},
  drop:{ink:0x959cc5,light:0xe3e9ff,brace:0,lunge:0,compress:.028,air:1.5},
};
const clampUnit=(n:number)=>Math.max(0,Math.min(1,n));
const ease=(q:number)=>q*q*(3-2*q);

export function enemyPerformance(tell:AttackTell|null,ground:boolean,quiet:boolean){
  if(!tell||quiet)return {x:0,y:0,sx:1,sy:1};
  const s=styles[tell.kind],q=clampUnit(tell.progress);
  // Recover starts from the residual loaded posture, never a new recoil;
  // the existing attack cel remains the principal motion and contact.
  const brace=tell.phase==='prepare'?ease(q):0;
  const release=tell.phase==='active'?Math.pow(1-q,2):0;
  const settle=tell.phase==='recover'?.28*Math.pow(1-q,2):0;
  return {x:tell.face*(-s.brace*brace+s.lunge*release-s.lunge*settle),
    y:ground?0:s.air*(release-brace),sx:1+s.compress*(brace-release*.42+settle),
    sy:1-s.compress*(brace-release*.55+settle)};
}

export type EnemyFxAnchor={x:number;feet:number;width:number;height:number;ground:boolean};
const project=(g:Phaser.GameObjects.Graphics,x:number,y:number,d:number,c:number,a:number)=>
  g.fillStyle(c,a).fillTriangle(x,y-d,x-d,y,x+d,y).fillTriangle(x,y+d,x-d,y,x+d,y);

/** Only adorns the enemy silhouette; never draws a line to the player or
 * suggests a hitbox/range. One small localized reaction instead of screen FX. */
export function drawEnemyPerformance(g:Phaser.GameObjects.Graphics,tell:AttackTell,p:EnemyFxAnchor,quiet:boolean){
  if(tell.phase==='recover'||quiet)return;
  const q=clampUnit(tell.progress),active=tell.phase==='active';
  if(active&&q>.48)return;
  const style=styles[tell.kind],dir=tell.face<0?-1:1;
  const x=Math.round(p.x),f=Math.round(p.feet),w=Math.min(p.width,64);
  const a=(active?.64*(1-q/.52):.26+.54*ease(q))*clampUnit(tell.intensity);
  const handY=f-Math.round(p.height*.62),handX=x+dir*Math.round(w*.41);
  const line=(u:number,v:number,dx:number,dy:number,c=style.light,opacity=a)=>
    g.lineStyle(1,c,opacity).lineBetween(u,v,u+dx,v+dy);
  const pixel=(u:number,v:number,c=style.light,opacity=a)=>g.fillStyle(c,opacity).fillRect(u,v,2,1);
  switch(tell.kind){
    case 'strike':
      if(q>.42||active){
        line(handX+dir*.6,handY+2,dir*5,-5,style.ink);
        pixel(handX+dir*6,handY-4);
        if(active)line(handX+dir*6,handY-4,dir*8,-3);
      }
      break;
    case 'shot':
      if(q>.28||active){
        line(handX,handY+1,dir*7,0,style.ink);
        line(handX+dir*8,handY+1,-dir*3,-2);
        line(handX+dir*8,handY+1,-dir*3,2);
      }
      break;
    case 'spell':
    case 'heal': {
      const cy=handY-5,d=active?4:2+(q>.65?1:0);
      project(g,handX,cy,d+1,style.ink,a*.56);
      project(g,handX,cy,d,style.light,a);
      if(tell.kind==='heal'){
        line(handX-3,cy,6,0,style.ink,a*.9);
        line(handX,cy-3,0,6,style.ink,a*.9);
      }else {
        pixel(handX+dir*5,cy-5,style.ink);
        pixel(handX-dir*6,cy+4,style.ink,a*.55);
      }
      break;
    }
    case 'drop':
      if(!active){line(x,f-Math.round(p.height)-3,0,-8,style.ink,a*.84);pixel(x-1,f-Math.round(p.height)-4)}
      else{line(x-4,handY,0,-9,style.ink,a*.58);line(x+5,handY+4,0,-8,style.light,a*.73)}
      break;
    case 'dive':
      if(q>.45||active){
        const behind=x-dir*Math.round(w*.42);
        line(behind,handY+2,-dir*7,-2,style.ink);
        line(behind+dir*2,handY-4,-dir*8,-2,style.light,a*.58);
      }
      break;
    case 'slam':
    case 'charge':
    case 'leap': {
      if(!p.ground||q<.36&&!active)break;
      const front=x+dir*Math.round(w*.46),rear=x-dir*Math.round(w*.45);
      line(front,f-1,dir*5,-2,style.ink);
      pixel(rear,f-2,style.ink);
      pixel(rear-dir*4,f-1,style.light,a*.64);
      if(active&&tell.kind==='slam'){
        line(front+dir*3,f-1,dir*7,-3,style.light,a*.8);
        pixel(front+dir*8,f-6,style.ink,a*.7);
      }
      break;
    }
  }
}
