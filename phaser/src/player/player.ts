import {ActorSpec,Fixture,Input,Weapon,approach} from '../core/types';
import {Body,Tiles} from '../physics/tiles';
import {Attack,createAttack,advanceAttack} from '../combat/attack';
import {PlayerVisualMotion} from '../animations/player-motion';
export class Player implements Body{
  readonly visual=new PlayerVisualMotion();hitWall=0;
  x:number;y:number;w:number;h:number;prevX:number;prevY:number;vx=0;vy=0;ground=true;stepUp=true;
  hp:number;shownHp:number;maxHp:number;face=1;invuln=0;stun=0;roll=0;rollCd=0;airRoll=true;airJump=1;coyote=.11;jumpBuffer=0;dashBuffer=0;attackBuffer=0;bufferSlot=0;combo=0;comboT=0;lastSlot=0;lunge=0;
  attack:Attack|null=null;time=0;attacks=0;rolls=0;jumps=0;lastInputTick=-1;kit:[string,string];ammo:Record<string,number>={};
  private stepTimer=0;
  constructor(readonly fixture:Fixture,p:ActorSpec,private readonly cue?:(name:string)=>void){this.x=this.prevX=p.x;this.y=this.prevY=p.y;this.w=p.w;this.h=p.h;this.hp=this.shownHp=p.hp;this.maxHp=p.maxHp;this.face=p.face;this.kit=[...fixture.kit]}
  get cx(){return this.x+this.w/2}get cy(){return this.y+this.h/2}
  hurtbox(){return{x:this.x+3,y:this.y+4,w:this.w-6,h:this.h-4}}
  damage(n:number,from:number){if(this.invuln>0||this.roll>0||this.hp<=0)return false;this.hp=Math.max(0,this.hp-n*this.fixture.unit);this.invuln=.9;this.stun=.16;this.visual.hurt=.28;this.attack=null;this.lunge=0;this.vx=this.cx>=from?300:-300;this.vy=-260;return true}
  step(dt:number,inp:Input,tiles:Tiles,fire:(a:Attack,previous:number)=>void){
    const oldVisual=this.visual.before(this,dt);
    this.time+=dt;
    for(const k of ['invuln','stun','rollCd','coyote','jumpBuffer','dashBuffer','attackBuffer','comboT','lunge'] as const)this[k]=Math.max(0,this[k]-dt);
    this.shownHp=this.shownHp>this.hp?approach(this.shownHp,this.hp,55*dt):this.hp;
    if(this.hp<=0){this.visual.ageGhosts(dt);return}
    const f=this.fixture,c=f.classInfo,h=inp.held,p=inp.pressed,dir=Number(h.has('right'))-Number(h.has('left'));
    if(this.ground){this.coyote=.11;this.airJump=1;this.airRoll=true}
    if(p.has('jump'))this.jumpBuffer=.15;
    if(p.has('dash'))this.dashBuffer=.10;
    if(this.dashBuffer>0&&this.rollCd<=0&&this.roll<=0&&this.stun<=0&&(this.ground||this.airRoll)){
      this.dashBuffer=0;this.attackBuffer=0;this.attack=null;this.lunge=0;this.jumpBuffer=0;this.roll=.34;this.rollCd=.55*(c.roll_cd??1);this.face=dir||this.face;this.invuln=Math.max(this.invuln,.36);if(!this.ground){this.airRoll=false;this.vy=Math.min(this.vy,-150)}this.rolls++;this.cue?.('roll');
    }
    if(this.roll>0){this.roll=Math.max(0,this.roll-dt);this.vx=this.face*(this.ground?330:360);this.vy=Math.min(f.maxFall,this.vy+f.gravity*dt*(this.ground?1:.3));this.visual.recordRoll(this.cx,this.y+this.h,this.face,this.roll)}
    else{
      const speed=250*c.speed*(this.attack&&this.ground?this.attack.weapon.move:1);
      if(this.stun<=0){this.vx=approach(this.vx,dir*speed,(this.ground?(dir?3800:4400):2600)*dt);if(dir&&!this.attack)this.face=dir}
      if(this.lunge>0&&this.attack)this.vx=this.face*(this.attack.weapon.lunge??150);
      this.vy=Math.min(f.maxFall,this.vy+f.gravity*dt);
      if(this.jumpBuffer>0&&this.stun<=0){
        if(this.coyote>0){this.vy=-680;this.coyote=0;this.jumpBuffer=0;this.jumps++;this.cue?.('jump');this.visual.jump=.16}
        else if(this.airJump>0&&!this.ground){this.vy=-620;this.airJump--;this.jumpBuffer=0;this.jumps++;this.cue?.('djump');this.visual.jump=.16}
      }
      if(this.vy<-260&&!h.has('jump'))this.vy=-260;
    }
    for(const id of new Set(this.kit)){const w=f.weapons[id];if(w.ammo)this.ammo[id]=Math.min(w.ammo[0],(this.ammo[id]??w.ammo[0])+dt/w.ammo[1])}
    if(p.has('attack')||p.has('attack2')){this.attackBuffer=.28;this.bufferSlot=p.has('attack')?0:1}
    if(!this.attack&&this.stun<=0&&this.roll<=0){
      const slot=this.attackBuffer>0?this.bufferSlot:h.has('attack')?0:h.has('attack2')?1:-1;
      if(slot>=0){const w=f.weapons[this.kit[slot]];if(!w.ammo||(this.ammo[w.id]??0)>=1){
        this.combo=this.comboT>0&&this.lastSlot===slot?(this.combo+1)%w.combo:0;this.lastSlot=slot;this.attack=createAttack(w,this.combo,this.face);this.attackBuffer=0;this.attacks++;if(w.kind==='melee'&&this.ground)this.lunge=.12;
      }}
    }
    // Native input -> attack/contact -> body movement order.
    if(this.attack&&!advanceAttack(this.attack,dt,c.atk_speed,fire)){this.attack=null;this.comboT=.35}
    const vyBefore=this.vy,wasGrounded=this.ground;
    tiles.move(this,dt,h.has('down'));
    if(!wasGrounded&&this.ground&&this.vy===0)this.cue?.('land');
    if(this.ground&&Math.abs(this.vx)>150&&this.roll<=0){
      this.stepTimer-=dt;
      if(this.stepTimer<=0){this.stepTimer=.11;this.cue?.('step')}
    }
    this.visual.after(this,oldVisual,dt,vyBefore,this.fixture.camera[0]);
    this.visual.ageGhosts(dt);
  }
}
