import {ActorSpec,Fixture,approach,overlap} from '../core/types';
import {Body,Tiles} from '../physics/tiles';
import {Player} from '../player/player';
export type EnemyState='idle'|'windup'|'attack'|'recover'|'hurt'|'dead'|'return'|'bones'|'charge'|'dizzy'|'leap'|'land_attack';
export class Enemy implements Body{
  x:number;y:number;w:number;h:number;prevX:number;prevY:number;vx=0;vy=0;ground=false;hp:number;maxHp:number;face:number;state:EnemyState='idle';timer=0;age=0;cool=.35;flash=0;struck=false;homeX:number;homeY:number;tx=0;ty=0;revived=false;stunGuard=0;flying:boolean;armor:boolean;vulnerability:number;hitWall=0;hitCeiling=false;
  constructor(readonly spec:ActorSpec){this.x=this.prevX=spec.x;this.y=this.prevY=spec.y;this.w=spec.w;this.h=spec.h;this.hp=spec.hp;this.maxHp=spec.maxHp;this.face=spec.face||1;this.homeX=this.x;this.homeY=this.y;this.cool=spec.cool;this.flying=spec.flying;this.armor=spec.armor;this.vulnerability=spec.vulnerability}
  get cx(){return this.x+this.w/2}get cy(){return this.y+this.h/2}
  get dead(){return this.state==='dead'}
  hurtbox(){return this.state==='bones'?{x:this.x-4,y:this.y+this.h-16,w:this.w+8,h:16}:this}
  hit(dmg:number,face:number,kb:number){
    if(this.dead)return false;
    if(this.state==='bones'){this.hp=0;this.enter('dead',.8);return true}
    const value=dmg*this.vulnerability;
    if(this.spec.sheet==='skeleton'&&!this.revived&&this.hp-value<=0){this.revived=true;this.hp=1;this.enter('bones',3.5);this.vx=0;return true}
    this.hp=Math.max(0,this.hp-value);this.flash=.12;
    if(this.hp<=0){this.enter('dead',.8);this.vx=0;return true}
    if(!this.spec.boss&&!this.armor&&this.stunGuard<=0){this.stunGuard=.48;this.enter('hurt',.12);this.vx=face*kb;this.vy=this.flying?0:-100}
    return true
  }
  enter(state:EnemyState,timer:number){this.state=state;this.timer=timer;this.age=0;this.struck=false}
  step(dt:number,p:Player,f:Fixture,tiles:Tiles,shoot:(e:Enemy)=>void,canStart:boolean){
    this.timer-=dt;this.cool=Math.max(0,this.cool-dt);this.age+=dt;this.flash=Math.max(0,this.flash-dt);this.stunGuard=Math.max(0,this.stunGuard-dt);
    if(this.dead){this.prevX=this.x;this.prevY=this.y;return}
    const dx=p.cx-this.cx,dy=p.cy-this.cy,bat=this.spec.flying,archer=this.spec.sheet==='archer',boss=this.spec.boss;
    const seen=Math.abs(dx)<(archer?420:boss?600:320)&&Math.abs(dy)<(bat?240:180)&&tiles.clear(this.cx,this.cy,p.cx,p.cy);
    if(this.state==='bones'){this.vx=0;if(this.timer<=0){this.hp=this.maxHp*.5;this.enter('idle',0);this.cool=.5}}
    else if(this.state==='hurt'){if(this.timer<=0)this.enter('idle',0)}
    else if(this.state==='idle'){
      this.face=dx<0?-1:1;
      if(bat){this.vx=approach(this.vx,(this.homeX-this.x)*1.5+Math.sin(this.age*1.5)*40,400*dt);this.vy=approach(this.vy,(this.homeY-this.y)*1.5+Math.cos(this.age*2.2)*40,400*dt)}
      else if(archer)this.vx=seen&&Math.abs(dx)<(this.hp<this.maxHp*.3?260:150)&&tiles.safeStep(this,-this.face)?-this.face*100:0;
      else this.vx=seen&&Math.abs(dx)>(boss?120:48)&&tiles.safeStep(this,this.face)?this.face*this.spec.speed:0;
      const eligible=archer?(Math.abs(dx)>=118||!tiles.safeStep(this,-this.face)):bat?Math.abs(dy)<120:boss?Math.abs(dx)<170:Math.abs(dx)<70&&Math.abs(dy)<60;
      if(seen&&eligible&&this.cool<=0&&(boss||canStart)){this.enter('windup',boss?.65:archer?.55:bat?.45:.5);this.vx=this.vy=0;this.tx=p.cx;this.ty=p.cy}
    }else if(this.state==='windup'){
      this.vx=0;if(bat)this.vy=0;if(archer)this.face=dx<0?-1:1;
      if(this.timer<=0){
        if(archer){if(Math.abs(dx)<540&&Math.abs(dy)<120&&tiles.clear(this.cx,this.cy,p.cx,p.cy)){shoot(this);this.cool=2.2}else this.cool=.8;this.enter('idle',0)}
        else{this.enter('attack',boss?.20:bat?.6:.16);
        if(bat){const d=Math.hypot(this.tx-this.cx,this.ty-this.cy)||1;this.vx=(this.tx-this.cx)/d*430;this.vy=(this.ty-this.cy)/d*430}
        else this.vx=this.face*(boss?440:160)}}
    }else if(this.state==='attack'){
      const range=boss?96:62;const box=bat?this:{x:this.cx+(this.face>0?0:-range),y:this.y+this.h*.24,w:range,h:this.h*.76};
      if(!archer&&!this.struck&&overlap(box,p.hurtbox())&&tiles.clear(this.cx,this.cy,p.cx,p.cy)){this.struck=p.damage(this.spec.dmg,this.cx)}
      if(this.timer<=0||(bat&&(this.hitWall||this.ground||this.hitCeiling))){this.enter(bat?'return':'recover',.55);this.vx=0}
    }else if(this.state==='recover'){this.vx=0;if(this.timer<=0){this.enter('idle',0);this.cool=1}}
    else if(this.state==='return'){const dx=this.homeX-this.x,dy=this.homeY-this.y,d=Math.hypot(dx,dy);if(d<14){this.enter('idle',0);this.cool=1.4}else{const v=Math.min(170,d*3.5);this.vx=dx/d*v;this.vy=dy/d*v}}
    if(!bat)this.vy=Math.min(f.maxFall,this.vy+f.gravity*dt);
    tiles.move(this,dt);
  }
}
