import {ActorSpec,Fixture,Input,approach,clamp} from '../core/types';
import {Body,Tiles} from '../physics/tiles';
import {Attack,advanceAttack} from '../combat/attack';
import {attackFootwork,recoveryMove} from '../combat/weapon-motion';
import {prepareAttack} from '../combat/prepare';
import {boostStormNeedle,stormNeedleId,stormChargeTime} from '../weapons/storm-needle';
import {PlayerVisualMotion} from '../animations/player-motion';

type SlamImpact=(x:number,y:number,radius:number,damage:number)=>void;
const GROUND_GRACE=.11,JUMP_QUEUE=.15,JUMP_RISE=.055,ROLL_TIME=.34,ROLL_QUEUE=.13;
export class Player implements Body{
  safePosition?:[number,number];
  biomeSpeed=1;
  terrainTraction=1;
  readonly visual=new PlayerVisualMotion();hitWall=0;
  x:number;y:number;w:number;h:number;prevX:number;prevY:number;vx=0;vy=0;ground=true;stepUp=true;readonly cornerNudge:number;
  hp:number;shownHp:number;maxHp:number;face=1;invuln=0;stun=0;
  roll=0;rollCd=0;airRoll=true;airJump=1;coyote=0;jumpBuffer=0;dashBuffer=0;
  private dashDirection=0;
  private jumpRise=0;
  stormCharge:{slot:0|1;seconds:number}|null=null;
  attackBuffer=0;bufferSlot=0;combo=0;comboT=0;lastSlot=0;lunge=0;
  attack:Attack|null=null;time=0;deathAge=0;attacks=0;rolls=0;jumps=0;lastInputTick=-1;
  kit:[string,string];ammo:Record<string,number>={};fizzle=0;
  flasks:number;readonly maxFlasks:number;healT=0;
  shield=0;shieldT=0;throwT=0;throwDuration=.24;castFlash=0;
  wardCd=0;springCd=0;braceCd=0;lastLightUsed=false;guildHealUntil=0;
  private guardUntil=0;
  private noCut=false;
  private previousSlot:number|null=null;
  private readonly paths:readonly string[];
  private readonly incoming:number;
  private readonly nativeMovement:boolean;
  private readonly styledAttacks:boolean;
  private readonly gifts:readonly number[];
  dmgLvl=0;brut=0;tact=0;
  slam=false;slamAge=0;slamRecovery=0;
  private stepTimer=0;

  constructor(readonly fixture:Fixture,p:ActorSpec,private readonly cue?:(name:string)=>void){
    this.x=this.prevX=p.x;this.y=this.prevY=p.y;this.w=p.w;this.h=p.h;
    const mods=fixture.modifiers,act=mods?.ascension;
    const tier=Math.trunc(clamp(act?.tier??0,0,4));
    this.incoming=fixture.rules?.incomingDamage?.[act?.returning?1:0][tier]??1;
    this.gifts=act?.returning?act.gifts:[];
    this.maxHp=(fixture.classInfo.hp??p.maxHp)+12*(mods?.surv??0)+20*(mods?.hearts??0);
    this.airJump=mods?.doubleJump===false?0:1;
    this.hp=this.shownHp=p.hp===p.maxHp?this.maxHp:Math.min(p.hp,this.maxHp);
    this.flasks=this.maxFlasks=(fixture.classInfo.flasks??2)+(mods?.extraFlasks??0);
    if((fixture.practice?.fracture??0)>=2)this.flasks=Math.max(1,this.maxFlasks-1);
    this.nativeMovement=fixture.movementProfile!=='agile';
    this.styledAttacks=fixture.weaponFootwork===true;
    this.cornerNudge=this.nativeMovement?0:5;
    this.face=p.face;this.ground=p.ground??true;this.coyote=this.ground||this.nativeMovement?GROUND_GRACE:0;
    this.kit=[...fixture.kit];
    this.paths=mods?.engravings?.paths??[];
    this.dmgLvl=mods?.dmgLvl??0;
    this.brut=mods?.brut??0;
    this.tact=mods?.tact??0;
  }
  get cx(){return this.x+this.w/2}
  get cy(){return this.y+this.h/2}
  hurtbox(){return{x:this.x+3,y:this.y+4,w:this.w-6,h:this.h-4}}

  ammoMax(id:string){
    const ammo=this.fixture.weapons[id].ammo;
    return ammo?ammo[0]*(ammo[1]===0?1:(this.fixture.classInfo.ammo_cap??1)):0;
  }
  onKill(){
    if(this.hp<=0)return 0;
    const before=this.hp;
    this.hp=Math.min(this.maxHp,this.hp+(this.fixture.classInfo.killheal??0));
    return this.hp-before;
  }
  // Masteries, gear and guild bonuses share one timer across both slots.
  guard(amount:number){
    if(this.time<this.guardUntil)return;
    this.shield=Math.max(this.shield,amount);
    this.shieldT=Math.max(this.shieldT,2);
    this.guardUntil=this.time+6;
  }
  private activePaths(dt:number,inp:Input){
    this.wardCd=Math.max(0,this.wardCd-dt);
    this.springCd=Math.max(0,this.springCd-dt);
    this.braceCd=Math.max(0,this.braceCd-dt);
    if(this.stun>0||this.hp<=0)return;
    if(!this.ground&&this.springCd===0&&inp.pressed.has('spring')&&this.paths.includes('spring')){
      this.vy=-490;this.springCd=5;this.noCut=true;
      this.cue?.('djump');
    }
    if(this.braceCd===0&&inp.pressed.has('brace')&&this.paths.includes('brace')){
      this.shield=Math.max(this.shield,24);
      this.shieldT=Math.max(this.shieldT,2);
      this.braceCd=12;
      this.cue?.('spell');
    }
  }
  damage(n:number,from:number){
    if(this.invuln>0||this.roll>0||this.hp<=0)return false;
    const unit=this.fixture.unit;
    const reduction=this.fixture.classInfo.reduction??0;
    n*=this.incoming;
    n*=1-(this.gifts.includes(1)?Math.min(.65,reduction+.10):reduction);
    if(this.paths.includes('mail'))n*=.9;
    if(this.shield>0){
      const absorbed=Math.min(this.shield,n*unit);
      this.shield-=absorbed;
      n-=absorbed/unit;
      this.cue?.('shield');
      // A fully absorbed strike grants brief protection without interrupting
      // attacks or the flask. The threshold is in native damage units.
      if(n<=.01){this.invuln=.45;return true}
    }
    this.hp=Math.max(0,this.hp-n*unit);
    if(this.hp===0&&!this.lastLightUsed&&this.paths.includes('last_light')){
      this.lastLightUsed=true;this.hp=1;
    }
    this.invuln=.9;this.stun=.16;this.visual.hurt=.28;
    this.attack=null;this.cancelStormCharge();this.lunge=0;this.healT=0;
    this.vx=this.cx>=from?300:-300;this.vy=-260;
    return true;
  }
  private drink(dt:number,held:boolean){
    if(!held||!this.ground||this.flasks<=0||this.hp>=this.maxHp||this.roll>0||this.attack||this.stormCharge||this.stun>0){
      this.healT=0;
      return false;
    }
    this.healT+=dt;
    if(this.healT>=.6){
      this.healT=0;this.flasks--;
      const pct=this.fixture.classInfo.heal??.45;
      const gain=(this.gifts.includes(3)?Math.min(.90,pct+.10):pct)+(this.paths.includes('herbs')?.1:0);
      this.hp=Math.min(this.maxHp,this.hp+this.maxHp*gain);
      this.cue?.('heal');
    }
    return true;
  }

  private cancelSlam(){
    this.slam=false;this.slamAge=0;this.slamRecovery=0;
  }
  private updateSlam(dt:number,inp:Input){
    this.slamRecovery=Math.max(0,this.slamRecovery-dt);
    if(this.stun>0||this.visual.hurt>0||this.roll>0){this.cancelSlam();return}
    if(this.slam)this.slamAge+=dt;
    if(!this.ground&&!this.slam&&!this.slamRecovery&&!this.attack&&!this.stormCharge&&
       !inp.pressed.has('dash')&&inp.held.has('down')&&inp.pressed.has('attack')){
      this.slam=true;this.slamAge=0;
      this.jumpBuffer=this.attackBuffer=this.coyote=this.lunge=0;
    }
  }

  cancelStormCharge(){this.stormCharge=null}

  clearInputIntent(){
    this.jumpBuffer=this.dashBuffer=this.attackBuffer=this.healT=0;
    this.dashDirection=0;
    this.cancelStormCharge();
  }

  private startAttack(slot:number,charged=false){
    this.attackBuffer=0;
    const w=this.fixture.weapons[this.kit[slot]];
    if(w.ammo&&this.ammo[w.id]<1){
      this.fizzle=.35;
      this.cue?.('ui_error');
      return;
    }
    this.combo=this.comboT>0&&this.lastSlot===slot?(this.combo+1)%w.combo:0;
    this.lastSlot=slot;
    this.attack=prepareAttack(this,w,this.combo,slot,this.previousSlot);
    if(charged)boostStormNeedle(this.attack);
    this.previousSlot=slot;
    this.attacks++;
    if(!this.styledAttacks&&w.kind==='melee'&&this.ground)this.lunge=.12;
  }

  step(dt:number,inp:Input,tiles:Tiles,fire:(a:Attack,previous:number)=>void,skills?:()=>void,onSlam?:SlamImpact){
    // Native PG.active runs before stun and shield timers are decremented.
    this.activePaths(dt,inp);
    const oldVisual=this.visual.before(this,dt);
    this.time+=dt;
    for(const k of ['invuln','stun','rollCd','coyote','jumpBuffer','jumpRise','dashBuffer','attackBuffer','comboT','lunge','fizzle','throwT','castFlash'] as const)this[k]=Math.max(0,this[k]-dt);
    this.shownHp=this.shownHp>this.hp?approach(this.shownHp,this.hp,55*dt):this.hp;
    if(this.shield>0){
      this.shieldT=Math.max(0,this.shieldT-dt);
      if(!this.shieldT)this.shield=0;
    }
    if(this.hp<=0){this.deathAge+=dt;this.cancelSlam();this.cancelStormCharge();this.visual.ageGhosts(dt);return}
    const f=this.fixture,c=f.classInfo,h=inp.held,p=inp.pressed,dir=Number(h.has('right'))-Number(h.has('left'));
    this.updateSlam(dt,inp);
    if(this.slam||h.has('down'))this.jumpBuffer=0;
    else if(p.has('jump'))this.jumpBuffer=JUMP_QUEUE;
    if(this.ground){this.coyote=GROUND_GRACE;this.airJump=f.modifiers?.doubleJump===false?0:1;this.airRoll=true}
    for(const id of new Set(this.kit)){
      const ammo=f.weapons[id].ammo;
      if(ammo){
        const max=this.ammoMax(id);
        this.ammo[id]=Math.min(max,(this.ammo[id]??max)+(ammo[1]>0?dt*(c.ammo_regen??1)/ammo[1]:0));
      }
    }
    const healing=this.drink(dt,h.has('heal'));
    if(this.stun>0)this.dashBuffer=0;
    else if(p.has('dash')){this.dashBuffer=this.nativeMovement?.10:ROLL_QUEUE;this.dashDirection=dir}
    if(this.dashBuffer>0&&this.rollCd<=0&&this.roll<=0&&(this.ground||this.airRoll)){
      this.cancelSlam();
      this.dashBuffer=0;this.attackBuffer=0;this.attack=null;this.cancelStormCharge();this.lunge=0;this.jumpBuffer=0;this.healT=0;
      this.roll=ROLL_TIME;this.rollCd=.55*((c.roll_cd??1)*(this.gifts.includes(0)?.85:1));this.face=(!this.nativeMovement&&this.dashDirection)||dir||this.face;
      this.invuln=Math.max(this.invuln,.36);
      if(!this.ground){this.airRoll=false;this.vy=Math.min(this.vy,-150)}
      this.rolls++;this.cue?.('roll');
    }
    const rolling=this.roll>0;
    if(rolling){
      // Build momentum into the first half, then return it through the exit.
      // The signed curve keeps the same roll reach and invulnerability window.
      const surge=this.nativeMovement?0:Math.sin((1-this.roll/ROLL_TIME)*2*Math.PI)*58;
      this.roll=Math.max(0,this.roll-dt);
      this.vx=this.face*((this.ground?330:360)+surge);
      this.vy=Math.min(f.maxFall,this.vy+f.gravity*dt*(this.ground?1:.3));
      this.visual.recordRoll(this.cx,this.y+this.h,this.face,this.roll);
    }else{
      const speed=healing?0:250*((c.speed??1)*(this.gifts.includes(0)?1.08:1))*(this.paths.includes('stride')?1.09:1)*(this.stormCharge&&this.ground ? .72 : this.attack&&this.ground?(this.styledAttacks?recoveryMove(this.attack):this.attack.weapon.move):1);
      if(this.stun<=0){
        const reverse=dir!==0&&this.vx*dir<0;
        const acceleration=this.nativeMovement?(this.ground?(dir?3800:4400):2600):this.ground?(dir?(reverse?6800:3800):5400):(dir?(reverse?3400:2600):2100);
        this.vx=approach(this.vx,healing?0:dir*speed,acceleration*dt*(this.ground?this.terrainTraction:1));
        if(dir&&!this.attack&&!healing)this.face=dir;
      }
      if(!this.styledAttacks&&this.lunge>0&&this.attack)this.vx=this.face*(this.attack.weapon.lunge??150);
      else if(this.styledAttacks&&this.attack&&this.ground&&this.stun<=0&&!healing)this.vx=attackFootwork(this.attack,this.vx,dir,dt);
      this.vy=Math.min(f.maxFall,this.vy+f.gravity*dt);
      if(this.jumpBuffer>0&&this.stun<=0&&!healing){
        if(this.coyote>0){this.vy=-680;this.coyote=0;this.jumpBuffer=0;this.noCut=false;this.jumpRise=this.nativeMovement?0:JUMP_RISE;this.jumps++;this.cue?.('jump');this.visual.launch(false)}
        else if(this.airJump>0&&!this.ground){this.vy=-620;this.airJump--;this.jumpBuffer=0;this.noCut=false;this.jumpRise=this.nativeMovement?0:JUMP_RISE;this.jumps++;this.cue?.('djump');this.visual.launch(true)}
      }
      if(this.vy<-260&&this.jumpRise<=0&&!h.has('jump')&&!this.noCut)this.vy=-260;
      if(this.vy>=0)this.noCut=false;
    }
    const button=['attack','attack2'] as const;
    if(this.stormCharge){
      const q=this.stormCharge;
      if(this.kit[q.slot]!==stormNeedleId||this.slam||this.stun>0||this.roll>0||
         p.has(button[1-q.slot])||p.has('dash')||h.has('heal'))this.cancelStormCharge();
    }
    if(!this.slam&&!this.stormCharge&&(p.has('attack')||p.has('attack2'))){
      this.attackBuffer=!this.nativeMovement&&rolling?Math.max(.28,this.roll+2*dt):.28;
      this.bufferSlot=p.has('attack')?0:1;
    }
    // Finish the final dodge tick before aiming a buffered strike. That
    // lets the first movement tick restore facing before a new hit is committed.
    if(!this.slam&&!this.slamRecovery&&!this.attack&&this.stun<=0&&this.roll<=0&&(!rolling||this.nativeMovement)&&!healing&&this.fizzle<=0){
      const fallback=h.has('attack')?0:h.has('attack2')?1:-1;
      const slot=this.attackBuffer>0?this.bufferSlot:fallback;
      if(!this.stormCharge&&slot>=0){
        if(this.kit[slot]!==stormNeedleId)this.startAttack(slot);
        else {
          this.attackBuffer=0;this.lastSlot=slot;this.stormCharge={slot:slot as 0|1,seconds:0};
        }
      }
      const q=this.stormCharge;
      if(q){
        if(h.has(button[q.slot]))q.seconds=Math.min(stormChargeTime,q.seconds+dt);
        else {
          this.cancelStormCharge();
          this.startAttack(q.slot,q.seconds>=stormChargeTime-1e-8);
        }
      }
    }
    if(this.attack&&!advanceAttack(this.attack,dt,c.atk_speed??1,(a,previous)=>{
      const w=a.weapon;
      if(w.tags.includes('parry')&&a.t<w.startup+w.active+.12)this.invuln=Math.max(this.invuln,.05);
      if(w.kind!=='melee'&&!a.fired&&a.t>=w.startup)this.castFlash=.15;
      fire(a,previous);
    })){this.attack=null;this.comboT=.35}
    // Native attack -> skill release -> movement -> landing impact.
    skills?.();
    if(this.slam){this.vx=0;this.vy=f.maxFall}
    const vyBefore=this.vy,wasGrounded=this.ground;
    tiles.move(this,dt,h.has('down')&&!this.slam);
    if(!wasGrounded&&this.ground&&this.vy===0){
      if(this.slam){
        this.slam=false;this.slamRecovery=.16;
        const multiplier=(1+.15*this.dmgLvl)*(c.dmg??1);
        onSlam?.(this.cx,this.y+this.h-5,66,18*clamp(multiplier,.5,2));
      }
      this.cue?.('land');
    }
    if(this.ground&&Math.abs(this.vx)>150&&this.roll<=0){
      this.stepTimer-=dt;
      if(this.stepTimer<=0){this.stepTimer=.11;this.cue?.('step')}
    }
    this.visual.after(this,oldVisual,dt,vyBefore,this.fixture.camera[0]);
    this.visual.ageGhosts(dt);
  }
}
