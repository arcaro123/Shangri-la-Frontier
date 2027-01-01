import type {MotionBeat} from '../bosses/motion-beats';
/** Visual input for the six material variants and the two 24-cell guardians.
 * Time, ages and countdowns are simulation seconds. The AI owns these values.
 * 'age' is time since entering the current state (or time since defeat).
 * 'alpha' is native opacity in bytes, used for the two teleporting mages.
 */
export interface GuardianState {
  time:number;
  motion?:MotionBeat;
  expressive?:boolean;
  sheet?:string;
  state?:string;
  age?:number;
  face?:number;
  vx?:number;
  vy?:number;
  flying?:boolean;
  ground?:boolean;
  awake?:boolean;
  dead?:boolean;
  tele?:number;
  tell?:number;
  warning?:number;
  pulse?:number;
  swing?:number;
  action?:string|null;
  actionAge?:number;
  script?:boolean;
  hurtUntil?:number;
  alpha?:number;
  fadeIn?:boolean;
  castUntil?:number;
  landUntil?:number;
  recoverUntil?:number;
  phaseChange?:number;
  flash?:number;
  phase?:number;
  variant?:boolean|number;
}

type Frame={role:string;index:number;between?:number};
type Layer=Frame & {alpha:number};
/** Draw previous first, then this pose. Both opacities are in [0,1]. */
export type GuardianPose=Layer & {face:number;previous?:Layer};

function index(n:number,progress:number){
  return Math.floor(Math.max(0,Math.min(.999999,progress))*n);
}
function opacity(alpha:number){
  // SPR.fade buckets translucency in steps of 32. Opaque frames bypass it.
  return alpha>=255?1:Math.max(0,Math.floor(alpha/32)*32/255);
}

// full_enemy_animation.boss_pose uses the arena timers, even when the
// underlying enemy state has already returned to idle.
function materialFrame(sheet:string,c:Record<string,number>,s:GuardianState):Frame {
  const {time,state,age=0,tele=0,warning=0,swing=0,alpha=255}=s;
  const n=c.attack,cut=Math.max(1,Math.min(n-1,6));
  const alert=Math.max(tele,warning);
  const clip=(role:string,first:number,end:number,progress:number,loop=false):Frame=>{
    const f=first+Math.max(0,Math.min(.999999,progress))*(end-first);
    const i=Math.floor(f),next=i+1<end?i+1:loop?first:undefined;
    return {role,index:i,...s.expressive&&f-i>=.5&&next!==undefined?{between:next}:{}};
  };
  if(sheet==='mage'&&alpha<255){
    const half=Math.floor(c.special/2),q=alpha/255;
    return {role:'special',index:s.fadeIn?half+index(c.special-half,q):index(half,1-q)};
  }
  if(sheet==='ogre'&&(state==='leap'||state==='land_attack'||state==='windup'&&s.action==='slam')){
    return state==='windup'?clip('special',0,4,1-tele/Math.max(.01,s.tell??tele)):
      state==='leap'?clip('special',4,4+Math.max(1,c.special-8),age/.7):
      clip('special',c.special-4,c.special,age/.6);
  }
  if(alert>0){
    const total=Math.max(.01,s.tell??alert,s.pulse??0,alert);
    return clip('attack',0,cut,1-alert/total);
  }
  const hurtUntil=s.hurtUntil??0;
  if(hurtUntil>time&&swing<=0&&state!=='charge'&&state!=='leap'&&state!=='land_attack'){
    return {role:'hurt',index:index(c.hurt,1-(hurtUntil-time)/.28)};
  }
  if(state==='dizzy')return {role:'hurt',index:Math.min(c.hurt-1,Math.floor(age*14))};
  const actionAge=s.actionAge??Infinity;
  if(sheet==='spider'&&s.script&&s.ground===false)return clip('attack',cut,n,.5-(s.vy??0)/1500);
  if(state==='charge')return clip('attack',cut,n,(age/.8)%1,true);
  // Preserve the exact initial attack cel until half its own duration; the
  // second half may use a pixel-registered midpoint. No timing is changed.
  if(swing>0||actionAge>=0&&actionAge<.45)return clip('attack',cut,n,actionAge/.45);
  if(Math.abs(s.vx??0)>6||s.flying&&Math.abs(s.vy??0)>6)return clip('walk',0,c.walk,(time*12%c.walk)/c.walk,true);
  return {role:'idle',index:Math.floor(time*7)%c.idle};
}

const CELLS=24;
function progress(remaining:number,duration:number){
  return index(CELLS,1-remaining/Math.max(.001,duration));
}
function byteAlpha(q:number){
  const n=255*q,lo=Math.floor(n);
  // Python round() resolves exact halves towards the even integer.
  return (n-lo===.5?lo+(lo%2):Math.round(n))/255;
}

/** One instance per DragonBoss or KingBoss. Sample once per simulation tick.
 * Repeated renders at the same time are idempotent. Do not share across actors.
 */
export class GuardianFlow {
  private last?:GuardianPose;
  private lastTime?:number;
  private phase?:number;
  private from?:Frame;
  private changedAt=0;
  private clock=0;
  private tele=0;
  private maxTele=0;
  private attack=0;
  private maxAttack=0;
  private recoverUntil=0;

  private frame(s:GuardianState):Frame{
    const {time:t,tele=0,swing=0,flash=0,phaseChange=0,castUntil=0,landUntil=0,vx=0,vy=0}=s;
    if(phaseChange>0){
      this.recoverUntil=0;
      return {role:'phase',index:progress(phaseChange,.95)};
    }
    const b=s.expressive?s.motion:undefined;
    const q=b?(t-b.start)/b.duration:1;
    if(b&&q>=0&&q<1){
      // These short atlas ranges contain the distinct contact poses; using
      // the whole 24-cell oscillation here hid fast releases in the blend.
      switch(b.kind){
        case 'rise':
          return {role:'flight',index:index(CELLS,(t*(s.sheet==='king'?1.9:1.55))%1)};
        case 'suspend':return {role:'windup',index:19+index(4,q)};
        case 'plunge':return {role:'flight',index:8+index(13,q*2.7)};
        case 'impact':
          this.recoverUntil=t+.28;
          return {role:'land',index:3+index(21,q)};
        case 'strike':
          return {role:b.accent%2?'attack_alt':'attack',index:4+index(19,q)};
        case 'breath':return {role:'attack_alt',index:6+index(14,q)};
        case 'cast':
          return {role:s.action==='orbs'||s.action==='crown'?'attack':'attack_alt',index:6+index(17,q)};
      }
    }
    if(tele>0){
      if(tele>this.tele+.001||this.last?.role!=='windup')this.maxTele=tele;
      return {role:'windup',index:progress(tele,this.maxTele)};
    }
    if(swing>0||castUntil>t){
      const role=s.variant?'attack_alt':'attack';
      const remaining=Math.max(swing,castUntil-t);
      if(remaining>this.attack+.001||this.last?.role!==role)this.maxAttack=Math.max(.01,remaining);
      this.attack=remaining;
      this.recoverUntil=t+.32;
      return {role,index:progress(remaining,this.maxAttack)};
    }
    if(landUntil>t){
      this.recoverUntil=t+.28;
      return {role:'land',index:progress(landUntil-t,.40)};
    }
    if(flash>0)return {role:'hurt',index:progress(flash,.12)};
    if(this.recoverUntil>t)return {role:'recover',index:progress(this.recoverUntil-t,.32)};
    const airborne=s.flying||s.ground===false;
    let role='idle';
    if(s.awake!==false){
      if(airborne&&(Math.abs(vx)>40||Math.abs(vy)>55||!s.flying))role='flight';
      else if(Math.abs(vx)>15&&!airborne)role='walk';
      else if(Math.floor(t/3.6)%3===1)role='idle_alt';
    }
    const dt=Math.max(0,Math.min(.1,t-(this.lastTime??t)));
    const rate=role==='walk'?1.15+Math.min(.8,Math.abs(vx)/400):
      role==='flight'?1.15+Math.min(.7,Math.abs(vy)/500):.64+.12*Math.sin(t*1.7)+.09*Math.sin(t*.53+1);
    this.clock+=dt*rate;
    return {role,index:Math.floor(this.clock*CELLS)%CELLS};
  }

  sample(s:GuardianState):GuardianPose{
    const {time,phase=1,face=1}=s;
    if(this.last&&this.lastTime===time&&phase===this.phase&&face===this.last.face)return this.last;
    if(s.recoverUntil!==undefined)this.recoverUntil=s.recoverUntil;
    const frame=this.frame(s);
    this.tele=s.tele??0;
    if(frame.role!=='attack'&&frame.role!=='attack_alt')this.attack=0;
    // smooth_draw never crossfades a mirrored body or a phase colour change.
    const continuous=this.last&&this.phase===phase&&this.last.face===face;
    if(!continuous||this.last?.role!==frame.role){
      this.changedAt=time;
      this.from=continuous&&this.last?{role:this.last.role,index:this.last.index}:undefined;
    }
    const contact=s.expressive&&s.motion&&['plunge','strike','breath','cast','impact'].includes(s.motion.kind)&&time-s.motion.start<.07;
    const k=Math.max(0,Math.min(1,(time-this.changedAt)/(contact?.045:.10)));
    const pose:GuardianPose={...frame,face,alpha:1};
    if(this.from&&k<1){
      const blend=k*k*(3-2*k);
      pose.previous={...this.from,alpha:byteAlpha(1-blend)};
      pose.alpha=byteAlpha(blend);
    }else this.from=undefined;
    this.lastTime=time;
    this.phase=phase;
    return this.last=pose;
  }
}

/** Sheet names follow full_enemy_animation.BOSS_SHEETS and boss_motion.CELL.
 * Pass the actor's GuardianFlow for continuous playback of dragon/king.
 */
export function guardianPose(sheet:string,clips:Record<string,number>,s:GuardianState,flow?:GuardianFlow):GuardianPose{
  const face=s.face??1,age=s.age??0;
  const major=sheet==='dragon'||sheet==='king';
  if(s.dead){
    if(major)return {role:'death',index:Math.min(CELLS-1,Math.floor(age*CELLS/1.45)),face,alpha:age>1.8?0:1};
    const alpha=opacity(Math.floor((clips.death/14+.5-age)*510));
    const i=Math.min(clips.death-1,Math.floor(age*14));
    return {role:'death',index:i,face,alpha,...s.expressive&&i+1<clips.death&&age*14-i>=.5?{between:i+1}:{}};
  }
  if(major)return (flow??new GuardianFlow()).sample(s);
  return {...materialFrame(sheet,clips,s),face,alpha:opacity(s.alpha??255)};
}
