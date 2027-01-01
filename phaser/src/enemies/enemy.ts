import type {Arena} from '../world/arena';
import {guardDamage,defenderAI} from './defenders';
import {heavyAI,heavyCrush} from './heavy';
import {jumperAI} from './jumpers';
import {rareArcher,variantTick} from './variants';
import {archerPeek,fieldAttackStage} from './attack-choice';
import {defensiveStep,fieldAim} from './field-tactics';
import {social} from './social';
import {ActorSpec,Fixture,approach,clamp,overlap} from '../core/types';
import {Body,Tiles} from '../physics/tiles';
import {Pursuit} from './pursuit';
import {Player} from '../player/player';
export type EnemyBounds={left:number;right:number;top:number;floor:number};
export type EnemyState='idle'|'windup'|'attack'|'recover'|'hurt'|'dead'|'return'|'bones'|'charge'|'dizzy'|'leap'|'land_attack'|'slam'|'chase'|'air'|'hang'|'drop'|'stagger'|'fade'|'appear'|'n3_channel'|'n3_reposition';
export class Enemy implements Body{
  readonly pursuit=new Pursuit();
  summoner?:Enemy;
  encounterBounds?:EnemyBounds;
  /** A wave actor can't be knocked, pushed or fly through the arena gates. */
  stayInEncounter(tiles:Tiles){
    const b=this.encounterBounds;
    if(!b)return;
    const x=clamp(this.x,b.left,b.right-this.w),y=clamp(this.y,b.top,b.floor-this.h);
    if(x===this.x&&y===this.y)return;
    if(x!==this.x){
      this.hitWall=this.x>x?1:-1;
      if(this.hitWall*this.vx>0)this.vx=0;
    }
    if(y!==this.y){
      if(this.y>y){this.ground=true;if(this.vy>0)this.vy=0}
      else{this.hitCeiling=true;if(this.vy<0)this.vy=0}
    }
    if(tiles.fits(this,x,y)){
      this.x=x;this.y=y;this.safePosition=[x,y];
    }else{
      // A sloping ceiling may touch the corner reached by a flyer. Fall
      // back to the last legal pose, not to the field outside the arena.
      const [oldX,oldY]=[this.prevX,this.prevY];
      if(oldX>=b.left&&oldX+this.w<=b.right&&oldY>=b.top&&oldY+this.h<=b.floor&&tiles.fits(this,oldX,oldY)){
        this.x=oldX;this.y=oldY;
      }else{
        this.x=clamp(this.homeX,b.left,b.right-this.w);
        this.y=b.floor-this.h;
      }
      this.vx=this.vy=0;
    }
  }
  private rng=1;
  random(){this.rng=(Math.imul(this.rng,1664525)+1013904223)>>>0;return this.rng/4294967296}
  anchorY=32;recoverAt=-Infinity;jumpingAttack=false;
  previousState:EnemyState|null=null;
  ogreJumpCooldown=0;ogreAttack:'swing'|'jump'='jump';
  alpha?:number;ascension?:number;variant?:'archer'|'mage'|'knight';
  slow=0;blind=0;poison=0;alert=0;
  enraged=false;
  angerTell=0;
  get passive(){return this.spec.neutral===true&&!this.enraged}
  /** Scale this instance alone. Templates and future respawns stay ordinary. */
  enrage(targetX:number,tell=true){
    if(!this.passive||this.dead)return false;
    this.enraged=true;
    const extra=this.maxHp*.55;
    this.hp+=extra;this.maxHp+=extra;
    this.spec.dmg*=1.65;
    if(this.spec.contact!==undefined)this.spec.contact*=1.65;
    this.angerTell=tell?.90:0;
    this.cool=Math.max(this.cool,this.angerTell+.30);
    this.alertAt(targetX);
    return true;
  }

  lastWeapon:string|null=null;
  poisonWeapon:string|null=null;
  private lastSeenX:number|null=null;
  alertAt(x:number){this.alert=4;this.lastSeenX=x}
  // Display-only clocks: never used for collision, input or AI decisions.
  walkPhase:number|null=null;flightPhase:number|null=null;moved:number|null=null;
  walkPhaseBefore:number|null=null;flightPhaseBefore:number|null=null;
  aimLocked=false;
  trackAim(x:number,y:number,commitIn=.20){
    if(this.aimLocked)return;
    this.tx=x;this.ty=y;this.face=x<this.cx?-1:1;
    if(this.timer<=commitIn)this.aimLocked=true;
  }
  shotAt=-Infinity;shotFace=1;hurtUntil=0;
  x:number;y:number;w:number;h:number;prevX:number;prevY:number;vx=0;vy=0;ground=false;stepUp=true;hp:number;maxHp:number;face:number;state:EnemyState='idle';timer=0;age=0;visualStateAt:number|null=null;visualDuration=0;cool=.35;flash=0;struck=false;homeX:number;homeY:number;tx=0;ty=0;revived=false;stunGuard=0;stun=0;time=0;patrolDir=1;safePosition?:[number,number];flying:boolean;armor:boolean;vulnerability:number;hitWall=0;hitCeiling=false;
  constructor(readonly spec:ActorSpec,seed=31749){
    if(spec.neutral)this.spec={...spec};
    this.state=spec.state??(spec.sheet==='spider'?'chase':'idle');
    this.variant=spec.variant;this.ascension=spec.ascension;
    this.rng=Array.from(spec.id).reduce((n,c)=>Math.imul(n^c.charCodeAt(0),16777619)>>>0,seed);
    this.x=this.prevX=spec.x;this.y=this.prevY=spec.y;this.w=spec.w;this.h=spec.h;this.hp=spec.hp;this.maxHp=spec.maxHp;this.face=spec.face||1;this.homeX=spec.home?spec.home[0]-this.w/2:this.x;this.homeY=spec.home?spec.home[1]-this.h/2:this.y;this.ground=spec.ground??false;this.stepUp=spec.stepUp??true;this.cool=spec.cool;this.flying=spec.flying;this.armor=spec.armor;this.vulnerability=spec.vulnerability;this.time=spec.initialTime??0;this.patrolDir=spec.patrolDir??1;}
  get cx(){return this.x+this.w/2}get cy(){return this.y+this.h/2}
  get dead(){return this.state==='dead'}
  hurtbox(){return this.state==='bones'?{x:this.x-4,y:this.y+this.h-16,w:this.w+8,h:16}:this}
  hit(dmg:number,face:number,kb:number,tags:readonly string[]=[],a?:Arena){
    if(this.dead)return false;
    if(dmg>0&&this.enrage(a?.p.cx??this.cx-face*40))a?.cues.push('heavy');
    if(this.state==='bones'){this.enter('dead',.8);return true}
    if(!this.spec.boss){
      if(this.spec.sheet==='knight'||this.spec.sheet==='mage')dmg=guardDamage(this,dmg,face,tags,a);
      if(tags.includes('crush'))dmg*=heavyCrush(this);
    }
    dmg*=this.vulnerability;
    // Skeleton.hit handles the first lethal strike before Enemy.hit applies tags.
    if(this.spec.sheet==='skeleton'&&!this.revived&&this.hp-dmg<=0){
      this.revived=true;this.hp=1;this.enter('bones',3.5);this.vx=0;this.flash=.12;return true;
    }
    if(this.armor&&tags.includes('crush'))dmg*=1.4;
    this.hp-=dmg;this.flash=.12;this.hurtUntil=this.time+.28;this.alert=4;
    if(tags.includes('slow'))this.slow=1.8;
    if(tags.includes('poison')){this.poison=4;this.poisonWeapon=this.lastWeapon}
    if(!this.spec.boss&&this.stunGuard<=0&&this.stun<=0){
      if(tags.includes('stun')){
        // A heavy stun pauses an existing tell. Ordinary knockback cancels it.
        this.stun=(this.armor||this.spec.elite) ? .48 : .72;
        this.stunGuard=2.6;this.vx=0;
      }else if(!this.armor){
        this.stun=.12;this.stunGuard=.48;
        this.vx=face*kb;this.vy=this.flying?0:-100;
        // The bat's attack represents native "swoop", which is not cancelled.
        if(this.state==='windup'||(this.state==='attack'&&!this.flying))this.enter(this.spec.sheet==='spider'?'chase':'idle',0);
      }
    }
    if(this.hp<=0){this.enter('dead',.8);this.vx=0;return true}
    return true
  }
  applySmoke(){
    if(this.dead)return;
    this.blind=3.5;this.alert=0;this.slow=Math.max(this.slow,2.5);
  }
  /** Shared by ordinary enemies and the guardian. Returns the actor's local step. */
  advanceEffects(dt:number):number{
    if(this.dead)return dt;
    // Only the slow timer and stun guard run in world time. The remaining
    // clocks and movement use the full slowed step, including its last tick.
    this.stunGuard=Math.max(0,this.stunGuard-dt);
    if(this.slow>0){
      this.slow=Math.max(0,this.slow-dt);
      dt*=.45;
    }
    this.blind=Math.max(0,this.blind-dt);
    this.alert=Math.max(0,this.alert-dt);
    if(this.poison>0){
      this.hp-=7*Math.min(dt,this.poison);
      this.poison=Math.max(0,this.poison-dt);
      // Poison bypasses direct-hit reactions and credits the original weapon.
      if(this.hp<=0){this.lastWeapon=this.poisonWeapon;this.enter('dead',.8)}
    }
    return dt;
  }
  enter(state:EnemyState,timer:number){if(this.state!==state){this.previousState=this.state;this.visualStateAt=this.time;this.visualDuration=Math.max(.01,timer)}this.state=state;this.timer=timer;this.age=0;this.struck=false;if(state==='windup')this.aimLocked=false}
  step(dt:number,p:Player,f:Fixture,tiles:Tiles,shoot:(e:Enemy)=>void,canStart:boolean,budget={remaining:1},a?:Arena,holdOverhead=false){
    if(this.dead){this.prevX=this.x;this.prevY=this.y;return}
    const startTime=this.time;
    this.walkPhaseBefore=this.walkPhase;this.flightPhaseBefore=this.flightPhase;
    variantTick(this,dt);
    dt=this.advanceEffects(dt);
    const rate=!f.practice||this.spec.boss?1:f.practice.fracture>0?1.08:1+.12*f.practice.trial;
    this.time+=dt;this.cool=Math.max(0,this.cool-dt*rate);this.flash=Math.max(0,this.flash-dt);
    if(this.dead){this.prevX=this.x;this.prevY=this.y;return}
    this.age+=dt;
    // The native jump cooldown runs even while an attack occupies the AI.
    this.pursuit.jumpCd=Math.max(0,this.pursuit.jumpCd-dt);
    const stage=fieldAttackStage(this,a);
    const dx=p.cx-this.cx,dy=p.cy-this.cy,name=this.spec.sheet,bat=name==='bat',archer=name==='archer',boss=this.spec.boss;
    if(this.passive||this.angerTell>0){
      this.angerTell=Math.max(0,this.angerTell-dt);
      this.stun=Math.max(0,this.stun-dt);
      // A watchful neutral looks at passers-by but never chases or attacks.
      if(Math.abs(dx)>7&&Math.abs(dx)<200&&Math.abs(dy)<100&&tiles.clear(this.cx,this.cy,p.cx,p.cy))
        this.face=dx<0?-1:1;
      this.pursuit.reset();
      this.vx=approach(this.vx,0,510*dt);
      if(!this.flying)this.vy=Math.min(f.maxFall,this.vy+f.gravity*dt);
      tiles.move(this,dt,false);
      return;
    }
    // Native can_see (swoop, arrow release) tests geometry even in smoke.
    // sees_player and the pack pathfinder cannot acquire a new target in it.
    const seen=(bat||this.blind<=0)&&Math.abs(dx)<(archer?460:bat?300:boss?600:320)&&Math.abs(dy)<(archer?160:120)&&tiles.clear(this.cx,this.cy,p.cx,p.cy);
    const oldState=this.state,oldVx=this.vx,oldVy=this.vy,wasStunned=this.stun>0;
    const settling=a?.enemyPolish&&name==='spider'&&this.time-this.recoverAt<.20;
    const mobile=!settling&&(this.state==='idle'||this.state==='chase');
    if(this.stun>0||!mobile)this.pursuit.reset();
    const visible=p.hp>0&&this.blind<=0&&Math.abs(dx)<480&&Math.abs(dy)<240&&tiles.clear(this.cx,this.cy,p.cx,p.cy);
    const tactic=!!a&&!settling&&!this.flying&&(social(this,a,dt,visible,budget)||
      defensiveStep(this,p,tiles,f.enemyTactics??0,visible));
    const pursuing=!tactic&&this.stun<=0&&mobile&&!this.flying&&this.pursuit.update(this,tiles,f,p,this.time,dt,archer||name==='mage',this.blind>0?{remaining:0}:budget);
    const reach=name==='ogre'?360:name==='golem'?420:name==='knight'?340:Infinity;
    const approachTarget=visible&&!tactic&&!pursuing&&this.stun<=0&&mobile&&this.ground&&Math.abs(dx)>reach
      &&Math.abs(p.y+p.h-this.y-this.h)<95&&tiles.safeStep(this,Math.sign(dx));
    const flyingPursuit=visible&&this.stun<=0&&this.state==='idle'&&bat&&Math.hypot(dx,dy)>250;
    if(pursuing&&this.vx)this.face=this.vx>0?1:-1;
    if(approachTarget){
      this.face=this.patrolDir=Math.sign(dx);this.vx=this.face*(this.h>=100?72:110);
    }else if(pursuing||tactic){}else if(flyingPursuit){this.vx=Math.max(-150,Math.min(150,dx*1.3));this.vy=Math.max(-130,Math.min(130,(dy-30)*1.3))}
    else if(this.stun>0){this.stun-=dt;this.vx=approach(this.vx,0,900*dt)}
    else if(this.state==='bones'){this.timer-=dt;this.vx=0;if(this.timer<=0){this.hp=this.maxHp*.5;this.enter('idle',0);this.cool=.5}}
    else if(this.state==='hurt'){if(this.timer<=0)this.enter('idle',0)}
    else if(a&&(name==='slime'||name==='spider'))jumperAI(this,a,dt,canStart,holdOverhead);
    else if(a&&(name==='knight'||name==='mage'))defenderAI(this,a,dt,canStart);
    else if(a&&(name==='minotaur'||name==='ogre'||name==='golem'))heavyAI(this,a,dt,canStart);
    else if(archer&&rareArcher(this,p,tiles,dt)){}
    else if(this.state==='idle'){
      if(archer&&seen)this.face=dx<0?-1:1;
      if(bat){this.vx=approach(this.vx,(this.homeX-this.x)*1.5+Math.sin(this.time*1.5)*40,400*dt);this.vy=approach(this.vy,(this.homeY-this.y)*1.5+Math.cos(this.time*2.2)*40,400*dt);this.face=this.vx>=0?1:-1}
      else if(archer){
        if(stage>=3){
          if(seen)this.alert=3;
          const tooClose=Math.abs(dx)<(this.cool>.25?154:112);
          const keepRange=seen&&tooClose&&this.ground&&tiles.safeStep(this,-this.face);
          const peek=seen||this.blind>0?0:archerPeek(this,p,tiles);
          if(peek)this.face=peek;
          this.vx=keepRange?-this.face*100:peek*60;
        }else this.vx=seen&&Math.abs(dx)<(this.hp<this.maxHp*.3?260:150)&&tiles.safeStep(this,-this.face)?-this.face*100:0;
      }
      else{
        // Pack vision extends farther than the skeleton's attack range.
        // Continue towards the last sighting when a jump breaks line of sight.
        if(seen||(this.blind<=0&&Math.abs(dx)<480&&Math.abs(dy)<240&&tiles.clear(this.cx,this.cy,p.cx,p.cy))){
          this.lastSeenX=p.cx;
          this.alert=seen?3:Math.max(this.alert,3);
        }
        let reached=false;
        if(seen){
          if(Math.abs(dx)>10)this.face=this.patrolDir=dx<0?-1:1;
        }else{
          if(this.alert>0&&this.lastSeenX!==null){
            const delta=this.lastSeenX-this.cx;
            reached=Math.abs(delta)<24;
            if(!reached)this.patrolDir=delta<0?-1:1;
          }
          if(!reached)this.face=this.patrolDir;
        }
        const wait=seen&&Math.abs(dx)<220&&!canStart;
        let speed=seen?100*Math.max(.30,Math.min(1,(Math.abs(dx)-24)/100)):48*(this.alert>0?1.15:1);
        if(reached||wait||(seen&&this.cool>0&&Math.abs(dx)<60))speed=0;
        if(this.ground&&!tiles.safeStep(this,this.patrolDir)){speed=0;if(!seen&&this.alert<=0)this.patrolDir*=-1}
        this.vx=this.patrolDir*speed;
        if(wait&&Math.abs(dx)<65&&this.ground&&tiles.safeStep(this,-this.face))this.vx=-this.face*36;
      }
      const eligible=archer?(Math.abs(dx)>=(stage>=3?112:118)||!tiles.safeStep(this,-this.face)):bat?Math.abs(dy)<120:boss?Math.abs(dx)<170:Math.abs(dx)<70&&Math.abs(dy)<60;
      if(seen&&eligible&&(stage<3||!archer||Math.abs(dy)<116)&&this.cool<=0&&(boss||canStart)){this.enter('windup',boss?.65:archer?.55:bat?.45:.5);if(!archer&&!bat)this.vx=0;this.tx=p.cx;this.ty=p.cy;if(archer&&a?.enemyPolish)this.vx=0}
    }else if(this.state==='windup'){
      this.timer-=dt;this.vx=0;if(bat)this.vy=0;if(archer){if(a?.enemyPolish)fieldAim(this,p,tiles,f.enemyTactics??0,.20);else this.face=dx<0?-1:1;}
      if(this.timer<=0){
        if(archer){const tx=a?.enemyPolish?this.tx:p.cx,ty=a?.enemyPolish?this.ty:p.cy;if(Math.abs(tx-this.cx)<540&&Math.abs(ty-this.cy)<120&&tiles.clear(this.cx,this.cy,tx,ty)){shoot(this);this.shotAt=this.time;this.shotFace=this.face;this.cool=2.2}else this.cool=.8;this.enter('idle',0)}
        else{this.enter('attack',boss?.20:bat?.6:.16);
        if(bat){const d=Math.hypot(this.tx-this.cx,this.ty-this.cy)||1;this.vx=(this.tx-this.cx)/d*430;this.vy=(this.ty-this.cy)/d*430;this.face=this.vx>=0?1:-1}
        else this.vx=this.face*(boss?440:160)}}
    }else if(this.state==='attack'){
      this.timer-=dt;const range=boss?96:62;const box=bat?this:{x:this.cx+(this.face>0?0:-range),y:this.y+this.h*.24,w:range,h:this.h*.76};
      if(!archer&&!bat&&!this.struck&&overlap(box,p.hurtbox())&&tiles.clear(this.cx,this.cy,p.cx,p.cy)){this.struck=p.damage(this.spec.dmg,this.cx)}
      if(this.timer<=0||(bat&&(this.hitWall||this.ground||this.hitCeiling))){this.enter(bat?'return':'recover',.55);if(!bat)this.vx=0}
    }else if(this.state==='recover'){this.timer-=dt;this.vx=0;if(this.timer<=0){this.enter('idle',0);this.cool=1}}
    else if(this.state==='return'){const dx=this.homeX-this.x,dy=this.homeY-this.y,d=Math.hypot(dx,dy);if(d<14){this.enter('idle',0);this.cool=1.4}else{const v=Math.min(170,d*3.5);this.vx=dx/d*v;this.vy=dy/d*v}}
    const loco=(v:EnemyState)=>v==='idle'||v==='chase'||v==='return';if(!settling&&!tactic&&!approachTarget&&!pursuing&&!flyingPursuit&&!wasStunned&&this.stun<=0&&loco(oldState)&&loco(this.state)&&(bat||this.ground)){const target=this.vx;this.vx=approach(oldVx,target,(Math.abs(target)<Math.abs(oldVx)||oldVx*target<0?(bat?580:760):(bat?430:520))*dt);if(bat)this.vy=approach(oldVy,this.vy,430*dt);else if(Math.abs(this.vx)>1&&this.vy>=0&&!tiles.safeStep(this,this.vx>0?1:-1))this.vx=0}
    if(!this.flying)this.vy=Math.min(f.maxFall,this.vy+f.gravity*dt);
    tiles.move(this,dt,(tactic||pursuing)&&this.pursuit.drop);
    this.stayInEncounter(tiles);
    // full_enemy_animation advances the stride by the actual displacement
    // after collision resolution, including motion during non-walk poses.
    this.moved=bat?Math.hypot(this.x-this.prevX,this.y-this.prevY):Math.abs(this.x-this.prevX);
    if(this.moved>.01&&this.moved<120){
      const stride=Math.max(28,Math.min(94,this.h*.92));
      this.walkPhase=((this.walkPhase??0)+this.moved/stride)%1;
    }
    if(bat){
      // vortex_animation keeps a separate simulation clock for hovering.
      const rate=1.4+Math.min(1.2,Math.hypot(this.vx,this.vy)/240);
      this.flightPhase=((this.flightPhase??0)+(this.time-startTime)*rate)%1;
    }
  }
}
