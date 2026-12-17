import type Phaser from 'phaser';
import {wardActive} from '../enemies/variants';
import {packIndicator} from '../enemies/social';
import type {Arena} from '../world/arena';

type Graphics=Phaser.GameObjects.Graphics;
type Point={x:number;y:number};

function trail(g:Graphics,points:Point[],tint:number,opacity:number){
  for(const width of [5,2]){
    g.lineStyle(width,width===5?tint:0xfff5d6,width===5?opacity*.65:opacity);
    for(let i=1;i<points.length;i++){
      const u=points[i-1],v=points[i];
      g.lineBetween(u.x,u.y,v.x,v.y);
    }
  }
}

export function drawCombatEffects(g:Graphics,a:Arena,grip:Point|null){
  const p=a.p,t=a.ticks/60,atk=p.attack;
  if(atk&&grip&&atk.weapon.style==='whip'&&atk.t>=atk.weapon.startup-.02){
    const w=atk.weapon;
    const k=Math.max(0,Math.min(1,(atk.t-w.startup)/(w.active+.06)));
    const length=w.reach[0]*(.25+.75*k)*(atk.last?1.25:1);
    const points=Array.from({length:9},(_,i)=>({
      x:grip.x+p.face*length*i/8,y:grip.y+Math.sin(i*.75+atk.t*40)*7*(1-i/8)*(1-k*.6)
    }));
    trail(g,points,0x985e33,1);
  }
  if(p.shield>0)g.lineStyle(2,0x82cdff,.75).strokeCircle(p.cx,p.cy,30)
    .fillStyle(0x64bef5,.15).fillCircle(p.cx,p.cy,30);
  if(p.healT>0)g.lineStyle(2,0xb7ffcf).strokeCircle(p.cx,p.cy,18+p.healT*10);
  if(p.slam)g.lineStyle(2,0x89c5e1,.65).lineBetween(p.cx-10,p.cy-26,p.cx-10,p.cy-50)
    .lineBetween(p.cx+10,p.cy-24,p.cx+10,p.cy-44);
  for(const b of a.bolts)trail(g,b.points,0xffd840,Math.min(1,b.life*9));
  for(const b of a.blasts){
    const q=Math.min(1,b.life/.25);
    const tint=b.kind==='gel'||b.kind==='slam'?0x83ddff:0xff9140;
    const radius=b.radius*(1-q*q);
    g.fillStyle(tint,.16*q).fillCircle(b.x,b.y,radius)
     .lineStyle(2,tint,q).strokeCircle(b.x,b.y,radius)
     .lineStyle(1,0xfff0d7,.6*q).strokeCircle(b.x,b.y,radius*.84);
  }
  for(const trap of a.skills.traps){
    const {x,y}=trap,h=4+(trap.pop>0?14:trap.t>.6?6:0);
    g.fillStyle(0x704c32).fillRect(x-19,y-4,38,5);
    for(let j=-15;j<=15;j+=6){
      g.fillStyle(trap.cool>0?0x776b66:0xc2c5d3).fillTriangle(x+j-3,y-3,x+j,y-3-h,x+j+3,y-3);
    }
  }
  const smoke=a.skills.smoke;
  if(smoke){
    const age=1.8-smoke.life;
    for(let i=0;i<22;i++){
      const x=smoke.x+Math.sin(i*31.7)*(27+age*38);
      const y=smoke.y+Math.cos(i*13.9)*24-age*(20+i%6*5);
      g.fillStyle(i%2?0xa9aac2:0xb8a8ca,.22*smoke.life/1.8).fillCircle(x,y,9+i%7);
    }
  }
  for(const s of a.shots){
    if(!s.active)continue;
    const {x,y}=s;
    if(s.kind==='giant_fire'){
      const d=Math.sign(s.vx),r=s.w*.46;
      g.fillStyle(0xff431b,.16).fillCircle(x,y,r*1.35);
      for(let j=-1;j<=1;j++){
        const tip=x-d*r*(1.4+.22*Math.sin(t*15+2*j));
        g.fillStyle(0xd43718).fillTriangle(x,y+j*17-15,tip,y+j*20,x,y+j*17+15);
      }
      g.fillStyle(0xca2818).fillCircle(x,y,r).fillStyle(0xff7926).fillCircle(x,y,r*.79)
        .fillStyle(0xffef9c).fillCircle(x+d*5,y,r*.46);
    }else if(s.kind==='magic'){
      const color=s.hostile?0xb46eff:0x74cfff;
      g.fillStyle(color,.23).fillCircle(x,y,12).fillStyle(color).fillCircle(x,y,7)
        .fillStyle(0xfdeaff).fillCircle(x-1,y-2,3);
    }else if(s.kind==='bomb'){
      g.fillStyle(0x251d25).fillCircle(x,y,8).fillStyle(s.skill==='gel'?0x94dafe:0xff913c)
        .fillCircle(x,y,6).fillStyle(0xffedb5).fillRect(x-2,y-4,3,3).fillRect(x+3,y-10,3,4);
    }else if(s.kind==='ice'||s.kind==='veri'){
      const ice=s.kind==='ice',d=Math.sign(s.vx);
      g.fillStyle(ice?0x6fdcff:0x84e84e,.36).fillCircle(x,y,11)
       .fillStyle(ice?0xe0fbff:0xceff74).fillTriangle(x+d*10,y,x-d*8,y-6,x-d*8,y+6);
    }
  }
  for(const e of a.enemies){
    if(e.dead)continue;
    const x=e.cx,y=e.y-16,tactic=packIndicator(e);
    if(e.spec.sheet==='spider'&&(e.state==='hang'||e.state==='drop'))
      g.lineStyle(1,0xb7b5ca).lineBetween(x,e.anchorY,x,e.y+2);
    if(wardActive(e))g.lineStyle(1,0x92cbff,.9).strokeEllipse(x,e.cy,e.w+16,e.h+12);
    if(e.ascension!==undefined){
      const color=[0x7ee0be,0xefae58,0x92cbff,0xdf84eb][e.ascension];
      g.fillStyle(color).fillTriangle(x-18,y-5,x-23,y+4,x-13,y+4);
    }
    if(tactic==='heal'||e.state==='n3_channel'){
      g.fillStyle(0x172b22).fillRect(x-7,y-7,14,14).fillStyle(0x7cdba1).fillRect(x-4,y-1,8,2).fillRect(x-1,y-4,2,8);
      if(e.state==='n3_channel')g.fillRect(x-18,y-11,36*(1-e.timer/.95),2);
    }else if(tactic==='retreat')g.fillStyle(0xefc879).fillTriangle(x-5,y-3,x+5,y-3,x,y+4);
    else if(tactic==='rally')g.lineStyle(2,0xefc879).strokeCircle(x,y,5);
    if(!e.poison&&!e.slow&&!e.blind)continue;
    const tint=e.poison>0?0x85e269:e.blind>0?0xb7adc7:0x8cdfeb;
    for(let i=0;i<4;i++){
      g.fillStyle(tint,.8).fillRect(e.cx+Math.cos(i*1.6+t*3)*e.w*.42,e.y+e.h*(1-(t+i*.25)%1),3,3);
    }
  }
}
