import {ActorSpec,Fixture,approach,overlap} from '../core/types';
import {Body,Tiles} from '../physics/tiles';
import {Player} from '../player/player';
export type EnemyState='idle'|'windup'|'attack'|'recover'|'hurt'|'dead'|'return';
export class Enemy implements Body{
  x:number;y:number;w:number;h:number;prevX:number;prevY:number;vx=0;vy=0;ground=false;hp:number;maxHp:number;face:number;state:EnemyState='idle';timer=0;age=0;cool=.35;flash=0;struck=false;homeX:number;homeY:number;tx=0;ty=0;
  constructor(readonly spec:ActorSpec){this.x=this.prevX=spec.x;this.y=this.prevY=spec.y;this.w=spec.w;this.h=spec.h;this.hp=spec.hp;this.maxHp=spec.maxHp;this.face=spec.face||1;this.homeX=this.x;this.homeY=this.y}
  get cx(){return this.x+this.w/2}get cy(){return this.y+this.h/2}
  get dead(){return this.state==='dead'}
  hit(dmg:number,face:number,kb:number){if(this.dead)return false;this.hp=Math.max(0,this.hp-dmg);this.flash=.12;if(this.hp<=0){this.state='dead';this.timer=.8;this.age=0;this.vx=0;return true}if(!this.spec.boss){this.state='hurt';this.timer=.12;this.age=0;this.vx=face*kb;this.vy=this.spec.flying?0:-100}return true}
  enter(state:EnemyState,timer:number){this.state=state;this.timer=timer;this.age=0;this.struck=false}
  step(dt:number,p:Player,f:Fixture,tiles:Tiles,shoot:(e:Enemy)=>void,canStart:boolean){
    this.timer-=dt;this.cool=Math.max(0,this.cool-dt);this.age+=dt;this.flash=Math.max(0,this.flash-dt);
    if(this.dead){this.prevX=this.x;this.prevY=this.y;return}
    const dx=p.cx-this.cx,dy=p.cy-this.cy,bat=this.spec.flying,archer=this.spec.sheet==='archer',boss=this.spec.boss;
    const seen=Math.abs(dx)<(archer?420:boss?600:320)&&Math.abs(dy)<(bat?240:180)&&tiles.clear(this.cx,this.cy,p.cx,p.cy);
    if(this.state==='hurt'){if(this.timer<=0)this.enter('idle',0)}
    else if(this.state==='idle'){
      this.face=dx<0?-1:1;
      if(bat){this.vx=approach(this.vx,(this.homeX-this.x)*1.5+Math.sin(this.age*1.5)*40,400*dt);this.vy=approach(this.vy,(this.homeY-this.y)*1.5+Math.cos(this.age*2.2)*40,400*dt)}
      else this.vx=seen&&Math.abs(dx)>(archer?230:boss?120:66)?this.face*this.spec.speed:0;
      if(seen&&this.cool<=0&&(boss||canStart)&&Math.abs(dx)<(archer?390:bat?300:boss?170:70)){this.enter('windup',boss?.65:archer?.55:bat?.45:.5);this.vx=this.vy=0;this.tx=p.cx;this.ty=p.cy}
    }else if(this.state==='windup'){
      this.vx=0;if(bat)this.vy=0;
      if(this.timer<=0){this.enter('attack',boss?.20:archer?.18:bat?.6:.16);
        if(archer)shoot(this);
        else if(bat){const d=Math.hypot(this.tx-this.cx,this.ty-this.cy)||1;this.vx=(this.tx-this.cx)/d*430;this.vy=(this.ty-this.cy)/d*430}
        else this.vx=this.face*(boss?440:160)}
    }else if(this.state==='attack'){
      const range=boss?96:62;const box=bat?this:{x:this.cx+(this.face>0?0:-range),y:this.y+this.h*.24,w:range,h:this.h*.76};
      if(!archer&&!this.struck&&overlap(box,p)&&tiles.clear(this.cx,this.cy,p.cx,p.cy)){this.struck=p.damage(this.spec.dmg,this.cx)}
      if(this.timer<=0){this.enter(bat?'return':'recover',boss?.55:.55);this.vx=0}
    }else if(this.state==='recover'){this.vx=0;if(this.timer<=0){this.enter('idle',0);this.cool=1}}
    else if(this.state==='return'){const dx=this.homeX-this.x,dy=this.homeY-this.y,d=Math.hypot(dx,dy);if(d<14){this.enter('idle',0);this.cool=1.4}else{const v=Math.min(170,d*3.5);this.vx=dx/d*v;this.vy=dy/d*v}}
    if(!bat)this.vy=Math.min(f.maxFall,this.vy+f.gravity*dt);
    tiles.move(this,dt);
  }
}
