import {Fixture,Input,overlap} from '../core/types';
import {Tiles} from '../physics/tiles';
import {Player} from '../player/player';
import {Enemy} from '../enemies/enemy';
import {Attack,contact,strikeBox,activeContact,attackDamage} from '../combat/attack';
import {OgreController} from '../bosses/ogre';
import type {Box} from '../core/types';
export interface Shot{x:number;y:number;vx:number;vy:number;dmg:number;kb:number;life:number;hostile:boolean;active:boolean;w:number;h:number;kind:string}
export interface CombatLabel{x:number;y:number;text:string;color:string;life:number}
export interface Spark{x:number;y:number;vx:number;vy:number;life:number;active:boolean}
export class Arena{
  readonly tiles:Tiles;readonly p:Player;readonly enemies:Enemy[];readonly ogre:OgreController;readonly cues:string[]=[];readonly lights:{x:number;y:number;life:number}[]=[];readonly hazards:{box:()=>Box;life:number;dmg:number}[]=[];ticks=0;contacts=0;shotsFired=0;damageDealt=0;liveTicks=0;firstAttackInput:number|null=null;firstAttackTick:number|null=null;firstJumpTick:number|null=null;firstDashTick:number|null=null;
  readonly labels:CombatLabel[]=[];
  readonly shots:Shot[]=Array.from({length:64},()=>({x:0,y:0,vx:0,vy:0,dmg:0,kb:0,life:0,hostile:false,active:false,w:16,h:8,kind:'arrow'}));
  readonly sparks:Spark[]=Array.from({length:128},()=>({x:0,y:0,vx:0,vy:0,life:0,active:false}));
  constructor(readonly f:Fixture){this.tiles=new Tiles(f.grid,f.tile);this.p=new Player(f,f.player,name=>this.cues.push(name));this.enemies=f.actors.map(x=>new Enemy(x));const boss=this.enemies.find(e=>e.spec.boss);if(!boss)throw Error('Missing native arena guardian');this.ogre=new OgreController(boss,f,{cue:name=>this.cues.push(name),hazard:(box,life,dmg)=>this.hazards.push({box,life,dmg}),wave:(x,y,d,dmg)=>this.shot(x,y,d*340,0,dmg,0,true,38,26,1.8,'wave'),impact:(x,y)=>this.impact(x,y)})}
  shot(x:number,y:number,vx:number,vy:number,dmg:number,kb:number,hostile:boolean,w=16,h=8,life=1.2,kind='arrow'){const s=this.shots.find(x=>!x.active);if(!s)return;Object.assign(s,{x,y,vx,vy,dmg,kb,hostile,life,active:true,w,h,kind});if(!hostile)this.shotsFired++}
  impact(x:number,y:number){if(this.lights.length<8)this.lights.push({x,y,life:.18});for(let i=0;i<8;i++){const s=this.sparks.find(v=>!v.active);if(!s)break;const a=(i*2.399+this.ticks*.71);Object.assign(s,{x,y,vx:Math.cos(a)*150,vy:Math.sin(a)*150,life:.26,active:true})}}
  label(x:number,y:number,text:string,color:string){if(this.labels.length>=32)this.labels.shift();this.labels.push({x,y,text,color,life:.8})}
  hit(e:Enemy,dmg:number,face:number,kb:number){const before=e.hp;if(e.hit(dmg,face,kb)){if(e.hp<before){this.contacts++;this.damageDealt+=before-e.hp;const amount=dmg*e.vulnerability;this.label(e.cx,e.y-4,String(Math.trunc(amount)),amount>=20?'#ffeca0':'#ffffff');}this.cues.push(e.armor?'hit_armor':'hit');if(e.dead)this.cues.push(e.spec.boss?'die':'hit');this.impact(e.cx,e.cy)}}
  attack(a:Attack,prev:number){
    const p=this.p,w=a.weapon,damage=attackDamage(a,this.f.classInfo.dmg,this.f.classInfo.combo);
    if(prev<w.startup&&a.t>=w.startup)this.cues.push(w.kind==='ranged'?'shoot':w.style==='thrust'?'thrust':'slash');
    if(w.kind==='melee'){
      if(!activeContact(a,prev))return;
      const box=strikeBox(p,a);
      let landed=false;
      for(const e of this.enemies)if(!e.dead&&this.tiles.clear(p.cx,p.cy,e.cx,e.cy)&&contact(a,box,e.spec.id,e.hurtbox())){this.hit(e,damage,a.face,w.kb);landed=true}
      // Native hit_targets also intercepts hostile bullets/arrows during a
      // melee contact window. Waves are intentionally excluded.
      for(const s of this.shots){
        if(!s.active||!s.hostile||!['arrow','bullet'].includes(s.kind)||!overlap(box,{x:s.x-s.w/2,y:s.y-s.h/2,w:s.w,h:s.h}))continue;
        if(w.tags.includes('parry')){s.hostile=false;s.vx*=-1.4;s.vy*=-1.4;s.dmg*=3;s.life=2}
        else s.active=false;
        this.impact(s.x,s.y);
      }
      if(landed&&p.vy>0&&!p.ground)p.vy=Math.min(p.vy,40);
    }else if(!a.fired&&a.t>=w.startup){a.fired=true;if(w.ammo)p.ammo[w.id]--;this.shot(p.cx+a.face*26,p.cy-6,a.face*(w.speed??780),0,damage,w.kb,false)}
  }
  step(dt:number,inp:Input){
    const tick=this.ticks;
    if(this.p.hp>0)this.liveTicks++;
    if(this.firstAttackInput===null&&inp.held.has('attack'))this.firstAttackInput=tick;
    const hp=this.p.hp;
    this.ticks++;this.p.step(dt,inp,this.tiles,(a,t)=>this.attack(a,t));
    if(this.firstAttackTick===null&&this.p.attacks>0)this.firstAttackTick=tick;
    if(this.firstJumpTick===null&&this.p.jumps>0)this.firstJumpTick=tick;
    if(this.firstDashTick===null&&this.p.rolls>0)this.firstDashTick=tick;
    const budget={remaining:1};
    for(const e of this.enemies){if(e===this.ogre.e){this.ogre.step(dt,this.p,this.tiles);continue}e.step(dt,this.p,this.f,this.tiles,enemy=>{this.cues.push('shoot');const dx=this.p.cx-enemy.cx,dy=this.p.cy-enemy.cy-4,n=Math.hypot(dx,dy)||1;this.shot(enemy.cx+enemy.face*12,enemy.cy-4,dx/n*430,dy/n*430,enemy.spec.dmg,0,true,16,6,2.5)},this.enemies.filter(x=>x!==e&&!x.spec.boss&&(x.state==='windup'||x.state==='attack')&&Math.abs(x.cx-e.cx)<520&&Math.abs(x.cy-e.cy)<200).length<2,budget)}
    for(const s of this.shots){if(!s.active)continue;s.life-=dt;if(s.life<=0){s.active=false;continue}const count=Math.max(1,Math.ceil(Math.hypot(s.vx,s.vy)*dt/8));
      for(let i=0;i<count&&s.active;i++){s.x+=s.vx*dt/count;s.y+=s.vy*dt/count;if(this.tiles.solid(s.x,s.y)){s.active=false;break}
        const b={x:s.x-s.w/2,y:s.y-s.h/2,w:s.w,h:s.h};if(s.hostile){if(overlap(b,this.p.hurtbox())){this.p.damage(s.dmg,s.x);s.active=false}}
        else for(const e of this.enemies)if(!e.dead&&overlap(b,e.hurtbox())){this.hit(e,s.dmg,Math.sign(s.vx),s.kb);s.active=false;break}
      }}
    for(let i=this.hazards.length-1;i>=0;i--){const h=this.hazards[i];h.life-=dt;if(h.life<=0){this.hazards.splice(i,1);continue}const box=h.box();if(overlap(box,this.p.hurtbox()))this.p.damage(h.dmg,box.x+box.w/2)}
    // Pygame also updates newly defeated actors on the projectile impact tick.
    for(const e of this.enemies)if(e.dead&&!e.spec.boss)e.age+=dt;
    for(const e of this.enemies){if(e.dead||e.stun>0)continue;const dmg=e.spec.boss&&e.state==='charge'?e.spec.dmg:e.flying&&e.state==='attack'?(e.spec.contact??0):0;if(dmg&&overlap(e.hurtbox(),this.p.hurtbox())&&this.tiles.clear(e.cx,e.cy,this.p.cx,this.p.cy))this.p.damage(dmg,e.cx)}
    if(this.p.hp<hp){this.cues.push('hurt');if(this.p.hp<=0)this.cues.push('die');this.label(this.p.cx,this.p.y-6,'-'+Math.trunc(hp-this.p.hp+1e-8),'#ff5a5a')}
    for(let i=this.labels.length-1;i>=0;i--){const label=this.labels[i];label.life-=dt;label.y-=40*dt;if(label.life<=0)this.labels.splice(i,1)}
    for(let i=this.lights.length-1;i>=0;i--){this.lights[i].life-=dt;if(this.lights[i].life<=0)this.lights.splice(i,1)}
    for(const s of this.sparks){if(!s.active)continue;s.life-=dt;if(s.life<=0)s.active=false;else{s.x+=s.vx*dt;s.y+=s.vy*dt;s.vy+=280*dt}}
  }
}
