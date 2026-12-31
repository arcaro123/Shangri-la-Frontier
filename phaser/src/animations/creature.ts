import {clamp} from '../core/types';

/**
 * Read-only presentation input for the ten approved ordinary enemies.
 * All times are seconds on the actor's simulation clock. The timer counts
 * down, while age counts up. Optional fields are only needed by their action.
 */
export interface CreatureState {
  state:string; time:number; age:number; timer:number; face:number;
  visualStateAt?:number|null; visualDuration?:number; previousState?:string|null;
  vx?:number; vy?:number; ground?:boolean; flying?:boolean; hitWall?:number;
  moved?:number|null; walkPhase?:number|null; flightPhase?:number|null;
  flash?:number; stun?:number; hurtUntil?:number;
  shotAt?:number; shotFace?:number;
  ogreAttack?:'swing'|'jump'; jumpingAttack?:boolean; recoverAt?:number;
  variant?:'mage'|'archer'|'knight'; alpha?:number; // native 0–255
}
type Clips=Readonly<Record<string,number>>;
export type CreaturePose={role:'idle'|'walk'|'attack'|'special'|'hurt'|'death';index:number};

const attacks=new Set(['windup','attack','slam','swoop','air','drop','charge','pounce','leap','land_attack']);
const locomotion=new Set(['idle','walk','chase','return','drift','patrol']);
const activeDuration:Clips={knight:.2,skeleton:.16,golem:.35,ogre:.24,spider:.45,bat:.6,minotaur:1.3};
const fraction=(value:number)=>clamp(value,0,1);
const cell=(count:number,q:number)=>clamp(Math.floor(q*count),0,count-1);
const wrap=(phase:number)=>phase-Math.floor(phase);
function cycle(n:number,phase:number){
  // The neutral bookends are not part of a moving stride.
  return n>3?1+cell(n-2,wrap(phase)):cell(n,wrap(phase));
}
function release(e:CreatureState){
  const age=e.time-(e.shotAt??-Infinity);
  return e.state==='idle'&&age>=0&&age<.42?age:null;
}

/** Preserve the side used to launch a projectile throughout its follow-through. */
export function creatureFacing(e:CreatureState,role:string):number{
  return role==='attack'&&release(e)!==null?e.shotFace??e.face:e.face;
}

/** Phaser opacity. Preserve the integer precision of pygame.Surface.set_alpha. */
export function creatureAlpha(name:string,c:Clips,e:CreatureState):number{
  if(e.state==='dead'){
    const duration=c.death/14;
    const alpha=name==='archer'
      ?255*(1-(e.age-duration-.65)/.6)
      :(duration+.5-e.age)*510;
    return Math.floor(clamp(alpha,0,255))/255;
  }
  if(e.alpha!==undefined)return clamp(e.alpha,0,255)/255;
  if(name==='mage'&&(e.state==='fade'||e.state==='appear')){
    const q=fraction(e.timer/.3);
    return Math.floor(255*(e.state==='fade'?q:1-q))/255;
  }
  return 1;
}

/** Equivalent of the installed pixel_enemies.draw_enemy pose selection,
 * including full_enemy_animation, vortex_animation and exceptional_enemies.
 * This never starts, cancels or advances a combat action.
 */
export function creaturePose(name:string,c:Clips,e:CreatureState,phaseView?:Readonly<{walk:number|null;flight:number|null}>):CreaturePose{
  const {state,time,timer}=e;
  const age=e.visualStateAt==null?e.age:Math.max(0,time-e.visualStateAt);
  const duration=e.visualDuration??0;
  const progress=(fallback:number)=>fraction(timer>0&&duration>.011?1-timer/duration:age/fallback);
  const vx=e.vx??0,vy=e.vy??0;
  const cut=Math.min(c.attack-1,name==='archer'?4:6);

  if(state==='dead')return {role:'death',index:Math.min(c.death-1,Math.floor(e.age*14))};
  // Exceptional actions replace the base selection in the native draw path.
  if(e.variant==='archer'&&state==='n3_reposition')
    return {role:'walk',index:cell(c.walk,1-fraction(timer/.65))};
  if(e.variant==='mage'&&state==='n3_channel')
    return {role:'attack',index:cell(Math.floor(c.attack/2),1-fraction(timer/.95))};
  if(state==='bones'){
    const q=timer>.55?(3.5-timer)/.75:timer/.55;
    return {role:'death',index:cell(c.death,q)};
  }
  if(state==='stagger')return {role:'hurt',index:cell(c.hurt,progress(.6))};
  const until=e.hurtUntil??0,flash=e.flash??0;
  if((flash>0||until>time)&&(!attacks.has(state)||(e.stun??0)>0)){
    const q=until>time?1-(until-time)/.28:(.12-flash)/.28;
    return {role:'hurt',index:cell(c.hurt,q)};
  }

  const shot=release(e);
  if(shot!==null)return {role:'attack',index:cut+cell(c.attack-cut,shot/.42)};
  if(name==='ogre'){
    if(state==='windup'&&e.ogreAttack!=='swing')
      return {role:'special',index:cell(4,progress(.72))};
    if(state==='leap')return {role:'special',index:Math.min(c.special-5,4+Math.floor(age*10))};
    if(state==='land_attack'||(state==='recover'&&e.previousState==='land_attack'))
      return {role:'special',index:c.special-4+cell(4,progress(state==='recover'?.62:.28))};
  }
  if(state==='windup')return {role:'attack',index:cell(cut,progress(.55))};
  if(name==='slime'){
    const half=Math.floor(c.special/2);
    if((state==='air'||e.jumpingAttack)&&!e.ground){
      // Vertical speed keeps the compression and stretch aligned with the arc.
      const index=state==='air'?cell(half,(vy+480)/960):Math.min(half-1,Math.floor(age*15));
      return {role:'special',index};
    }
    if(state==='recover')return {role:'special',index:Math.min(c.special-1,half+Math.floor(age*18))};
  }
  if(name==='mage'&&(state==='fade'||state==='appear')){
    const half=Math.floor(c.special/2);
    return {role:'special',index:(state==='appear'?half:0)+cell(half,1-timer/.3)};
  }
  if(name==='minotaur'&&state==='dizzy')
    return {role:'special',index:Math.min(c.special-1,Math.floor(age*14))};
  if(state==='recover')return {role:'attack',index:c.attack-4+cell(4,progress(.45))};
  if(attacks.has(state)){
    const full=name==='bat'||name==='spider'||name==='minotaur';
    const end=full?c.attack:Math.max(cut+1,c.attack-3);
    return {role:'attack',index:cut+cell(end-cut,progress(activeDuration[name]??.4))};
  }

  const moving=Math.abs(vx)>6||(e.flying&&Math.hypot(vx,vy)>6);
  const walking=(locomotion.has(state)&&moving)||Math.abs(vx)>8||state==='return';
  if(walking){
    if(!e.flying&&e.moved!=null&&e.moved<.02&&(e.hitWall||Math.abs(vx)<8))
      return {role:'idle',index:Math.floor(time*7)%c.idle};
    const walk=phaseView?phaseView.walk:e.walkPhase,flight=phaseView?phaseView.flight:e.flightPhase;
    const phase=(e.flying?flight:null)??walk;
    if(phase!=null&&(e.flying||Math.abs(vx)>6))
      return {role:'walk',index:cycle(c.walk,!e.flying&&vx*e.face<0?-phase:phase)};
    if(locomotion.has(state))return {role:'walk',index:cell(c.walk,wrap(walk??time*1.1))};
    return {role:'walk',index:Math.floor(time*13)%c.walk};
  }
  const flight=phaseView?phaseView.flight:e.flightPhase;
  if(name==='bat'&&e.flying&&flight!=null&&locomotion.has(state)&&(e.stun??0)<=0)
    return {role:'walk',index:cycle(c.walk,flight)};
  if(name==='spider'&&state==='chase'&&Math.abs(vx)<8){
    const landing=time-(e.recoverAt??-Infinity);
    if(landing>=0&&landing<.2)return {role:'attack',index:Math.min(c.attack-1,10+Math.floor(landing/.2*3))};
  }
  return {role:'idle',index:Math.floor(time*8)%c.idle};
}
