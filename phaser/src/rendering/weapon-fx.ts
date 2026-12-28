import type Phaser from 'phaser';
import type {Attack} from '../combat/attack';
import {weaponMotion} from '../combat/weapon-motion';
import {clamp} from '../core/types';

type Graphics=Phaser.GameObjects.Graphics;
type Point={x:number;y:number};
const core=0xfff1cc;
const mix=(a:number,b:number,q:number)=>a+(b-a)*q;

function attackColor(a:Attack){
  const w=a.weapon;
  if(w.guardianGift&&w.color)return (w.color[0]<<16)|(w.color[1]<<8)|w.color[2];
  if(w.kind==='magic'){
    if(w.proj==='ice'||w.id==='bacul_gel')return 0x78e5ff;
    if(w.proj==='storm_needle')return 0x9fbfff;
    if(w.proj==='lightning'||w.id==='tom_llamps')return 0xe9ca7a;
    if(w.proj==='veri'||w.id==='bacul_veri')return 0xb8ef65;
    if(w.proj==='fire'||w.id==='bacul_foc')return 0xff9a55;
    return 0xbea5ff;
  }
  if(w.style==='shield')return 0x8ce5e4;
  if(w.style==='thrust')return 0xd5efff;
  if(w.style==='whip')return 0xd39056;
  if(w.kind==='ranged')return 0xe2d6ae;
  return a.last?0xffb76b:w.id==='katana'?0xb7dcff:0x9fe5e0;
}

/** Lean around the feet so the blade's painted pixels and a separate weapon layer stay attached. */
export function attackSilhouette(a:Attack,reduced:boolean){
  if(reduced)return {angle:0,drop:0};
  const {lean,drop}=weaponMotion(a);
  return {angle:lean*a.face,drop:a.air?0:drop};
}

function crescent(g:Graphics,x:number,y:number,d:number,rx:number,ry:number,lo:number,hi:number,c:number,alpha:number,width:number){
  const point=(angle:number,scale:number)=>({x:x+d*Math.cos(angle)*rx*scale,y:y+Math.sin(angle)*ry*scale});
  for(let i=0;i<10;i++){
    const u=i/10,v=(i+1)/10;
    const a=point(mix(lo,hi,u),1),b=point(mix(lo,hi,v),1);
    const ic=point(mix(lo,hi,u),1-width*(.13+.87*Math.sin(u*Math.PI)));
    const id=point(mix(lo,hi,v),1-width*(.13+.87*Math.sin(v*Math.PI)));
    g.fillStyle(c,alpha*(.27+.54*v)).fillTriangle(a.x,a.y,b.x,b.y,ic.x,ic.y).fillTriangle(ic.x,ic.y,b.x,b.y,id.x,id.y)
      .lineStyle(i>6?1.8:1,core,alpha*(.17+.59*v)).lineBetween(a.x,a.y,b.x,b.y);
  }
}
function streak(g:Graphics,x:number,y:number,d:number,length:number,c:number,opacity:number,width:number){
  g.fillStyle(c,opacity*.48).fillTriangle(x,y-width,x+d*length,y,x,y+width)
   .lineStyle(1.7,core,opacity*.9).lineBetween(x+d*5,y,x+d*length*.92,y);
}
function spark(g:Graphics,x:number,y:number,r:number,c:number,alpha:number){
  g.fillStyle(c,alpha).fillTriangle(x-r,y,x,y-r*.56,x+r,y).fillTriangle(x-r,y,x+r,y,x,y+r*.56);
}

export function drawWeaponFx(g:Graphics,a:Attack,grip:Point|null,center:Point,footY:number,ground:boolean,reduced:boolean){
  const {gesture,phase,q,tail}=weaponMotion(a);
  if(phase==='settle'&&a.t-a.weapon.startup-a.weapon.active>tail)return;
  const d=a.face,c=attackColor(a),x=center.x+d*8,y=center.y+1;
  const rx=clamp(a.weapon.reach[0]*(a.last?1.22:1)+8,26,135);
  const ry=clamp(a.weapon.reach[1]*.71,12,43);
  const rangedRelease=phase==='settle'&&a.weapon.kind!=='melee';
  const fade=phase==='prepare'?.28+.25*q:phase==='settle'?(rangedRelease?.86:.54)*(1-clamp((a.t-a.weapon.startup-a.weapon.active)/tail,0,1)):1-.19*q;
  const gleam=grip??{x:x+d*7,y:y-8};
  if(phase==='prepare'){
    if(gesture==='bow'||gesture==='bolt'){
      // Short sight line, not a trajectory or a hitbox.
      g.lineStyle(1,c,fade).lineBetween(gleam.x+d*10,gleam.y,gleam.x+d*(19+15*q),gleam.y);
    }else if(gesture==='cast'){
      g.lineStyle(1.5,c,fade).strokeCircle(gleam.x,gleam.y,5+5*q);
      spark(g,gleam.x,gleam.y,2+1.5*q,core,fade);
    }else if(q>.40){
      spark(g,gleam.x,gleam.y-8,3+q*3,c,fade);
    }
    return;
  }
  const motion=reduced?.7:phase==='settle'?1:Math.max(.18,q);
  switch(gesture){
    case 'slash':
    case 'quick':
    case 'cleave':
    case 'crush':{
      const heavy=gesture==='cleave'||gesture==='crush';
      const direction=gesture==='crush'?1:a.combo%2===1?-1:1;
      const start=gesture==='crush'?-1.42:gesture==='cleave'?-.95:a.last?-1.2:-.78;
      const end=gesture==='crush'?.58:.76;
      const yy=y+(gesture==='quick'&&a.combo%2===1?8:0);
      crescent(g,x,yy,d,rx*(gesture==='quick'?.88:1),ry, direction*start, direction*mix(start,end,motion),c,fade*(reduced?.57:1),heavy?.22:.14);
      if(!reduced&&(a.last||heavy)&&phase==='strike'&&q>.22){
        crescent(g,x-d*4,yy-2,d,rx*.83,ry*.87,direction*(start+.22),direction*mix(start+.22,end,motion),c,fade*.38,.10);
      }
      if(ground&&heavy&&phase==='strike'&&q>.35&&!reduced){
        const sx=x+d*rx*.58;
        for(let i=0;i<4;i++){const dx=(i-1.6)*(7+q*5);
          spark(g,sx+dx,footY-3-q*(5+i*2),3.7*(1-q*.5),0xd6ac87,fade*.55);}
      }
      break;
    }
    case 'thrust':{
      const length=rx*(.48+.52*motion);
      streak(g,x,y,d,length,c,fade,5);
      if(!reduced){
        streak(g,x+d*9,y-7,d,length*.84,c,fade*.63,2.1);
        streak(g,x+d*9,y+7,d,length*.73,c,fade*.48,2);
        spark(g,x+d*length,y,6,core,fade*.72);
      }
      break;
    }
    case 'whip':{
      let ox=gleam.x,oy=gleam.y;
      for(let i=1;i<=12;i++){
        const f=i/12,nx=gleam.x+d*rx*f*(.32+.68*motion);
        const ny=gleam.y+Math.sin(f*5.7-motion*5)*(13*(1-f)+3)*(reduced?.27:1);
        g.lineStyle(4-f*2,c,fade*.85).lineBetween(ox,oy,nx,ny).lineStyle(1,core,fade*.56).lineBetween(ox,oy,nx,ny);
        ox=nx;oy=ny;
      }
      spark(g,ox,oy,5.5,c,fade);
      break;
    }
    case 'guard':{
      const sx=x+d*rx*.52;
      g.lineStyle(2,c,fade*.91).strokeEllipse(sx,y,13+7*motion,ry*(1.15+.42*motion));
      if(!reduced)g.lineStyle(1,core,fade*.58).strokeEllipse(sx+d*5,y,18+9*motion,ry*(1.42+.5*motion));
      break;
    }
    case 'bow':case 'bolt':case 'throw':{
      const sx=gesture==='throw'?gleam.x:x+d*(gesture==='bolt'?28:19),sy=gesture==='throw'?gleam.y:y-5;
      streak(g,sx,sy,d,gesture==='bolt'?26:19,c,fade,gesture==='bolt'?5:2.6);
      if(!reduced){
        g.lineStyle(1,c,fade*.6).lineBetween(sx,sy-3,sx-d*(8+10*motion),sy-8)
          .lineBetween(sx,sy+3,sx-d*(8+10*motion),sy+8);
        spark(g,sx+d*3,sy,gesture==='bolt'?6:4,c,fade*.72);
      }
      break;
    }
    case 'cast':{
      g.lineStyle(1.6,c,fade).strokeEllipse(gleam.x,gleam.y,13+18*motion,10+11*motion);
      spark(g,gleam.x+d*4,gleam.y,4,c,fade*.85);
      if(!reduced){
        for(let i=0;i<4;i++){
          const theta=(i+.52)*Math.PI*.5+motion*1.14,r=10+12*motion;
          spark(g,gleam.x+Math.cos(theta)*r,gleam.y+Math.sin(theta)*r*.69,3.8,c,fade*.71);
        }
      }
      break;
    }
  }
}

export function portraitGrip<T extends Point&{angle:number}>(grip:T,x:number,y:number,angle:number):T{
  if(!angle)return grip;
  const c=Math.cos(angle*Math.PI/180),s=Math.sin(angle*Math.PI/180),dx=grip.x-x,dy=grip.y-y;
  return {...grip,x:x+dx*c-dy*s,y:y+dx*s+dy*c,angle:grip.angle+angle};
}
