import {bossReleaseWorld} from '../animations/boss-rig';
import type {MotionBeat,MotionKind} from './motion-beats';
import type {bossPace} from './progression';
/** Executor shared by the five minibosses and two final guardians.
 * The decision rules follow the installed boss_identity overrides. Randomness
 * uses the actor's seeded stream, independent of rendering and player weapons.
 */
import {clamp,type Box,type EnemySize} from '../core/types';
import type {Enemy} from '../enemies/enemy';
import type {Arena,Hazard} from '../world/arena';
import {arcane} from './arcane';
import {finalBosses} from './final';
import {ground} from './ground';
import {Special} from './special';
import {adaptiveAttack} from './adaptive';
import {observeAttack} from './attack-context';

type Script=Generator<number|(()=>boolean),void,unknown>;
export interface BossKit{
  options:(b:Director)=>string[];
  rest:(b:Director)=>number;
  idle:(b:Director,dt:number)=>void;
  actions:Record<string,(b:Director)=>Script>;
}

const kits:Record<string,BossKit>={...ground,...arcane,...finalBosses};
// Minimum telegraph and recovery durations from boss_identity.IDENTITY.
const pacing:Record<string,[number,number]>={
  GolemBoss:[.56,.90],SpiderQueen:[.46,.65],GhostBoss:[.52,.72],
  BlackKnight:[.50,.75],ArchMage:[.56,.80],DragonBoss:[.58,.85],KingBoss:[.62,.85]
};

export class Director{
  readonly kit:BossKit;
  readonly special:Special;
  readonly major:boolean;
  idle:number;
  script:Script|null=null;
  wait=0;
  condition:(()=>boolean)|null=null;
  auto=true;
  history:string[]=[];
  action:string|null=null;
  tele=0;tell=0;swing=0;
  actionAt=-Infinity;
  alpha=255;fadeIn=false;
  castUntil=0;landUntil=0;recoverUntil=0;breathRecoverUntil=0;
  opening?:{label:string;until:number;duration:number};
  showOpening(label:string,duration:number){
    this.opening={label,duration,until:this.time+duration};
  }
  motion?:MotionBeat;
  /** Rendering timestamp; never affects attacks, loot or collision. */
  pounceContactAt=-Infinity;
  markMotion(kind:MotionKind,duration:number,accent=0){
    this.motion={kind,start:this.time,duration,accent};
  }
  variant=false;visualPhase=1;phaseChange=0;

  constructor(readonly a:Arena,readonly e:Enemy,readonly kind:string,readonly pace?:ReturnType<typeof bossPace>){
    if(!Object.hasOwn(kits,kind))throw new Error('Guardià desconegut: '+kind);
    this.kit=kits[kind];
    this.special=new Special(kind);
    this.idle=e.spec.idle??1;
    this.major=kind==='DragonBoss'||kind==='KingBoss';
  }

  get distinct(){return !!this.pace&&this.pace.distinct!==false}
  get time(){return this.e.time}
  get arena():[number,number]{return this.e.spec.arena??[0,this.a.f.width]}
  get floor(){return this.a.f.floor}
  get block(){return this.kind==='BlackKnight'&&this.time>=this.recoverUntil&&this.tele<=0&&this.swing<=0&&this.e.state==='idle'}
  phase(){const {hp,maxHp}=this.e;return hp>maxHp*.66?1:hp>maxHp*.33?2:3}
  face(){this.e.face=this.a.p.cx>this.e.cx?1:-1}
  random(){return this.e.random()}
  range(lo:number,hi:number){return lo+(hi-lo)*this.random()}

  warn(duration:number){
    this.tele=this.tell=Math.max(duration,pacing[this.kind][0])+(this.pace?.warning??0);
    return this.tele;
  }

  shoot(angle:number,speed:number,radius=9,color=[255,90,120],dmg=this.e.spec.dmg){
    if(this.major)this.castUntil=this.time+.38;
    else this.actionAt=this.time;
    const [x,y]=this.major?bossReleaseWorld(this)??[this.e.cx,this.e.cy]:[this.e.cx,this.e.cy];
    const shot=this.a.shot(x,y,Math.cos(angle)*speed,Math.sin(angle)*speed,
      dmg,160,true,radius*2,radius*2,4,'bullet');
    if(shot){shot.color=color;if(this.kind==='KingBoss'&&(this.action==='aimed'||this.action==='orbs'))shot.bossFx='spell';}
  }
  hazard(box:()=>Box,life:number,dmg:number,delay=0,color?:number[],visual?:Hazard['visual'],useActorClock=false){
    const h:Hazard=visual?{box,life,dmg,delay,color,visual}:{box,life,dmg,delay,color};
    if(useActorClock&&delay>0){
      const until=this.time+delay;h.maxDelay=delay;h.arming=()=>until-this.time;
    }
    this.a.hazards.push(h);
  }
  summon(key:string,x:number,bottom:number,size?:EnemySize){
    this.a.summon(key,x,bottom,size);
  }

  begin(key:string){
    if(!Object.hasOwn(this.kit.actions,key))throw new Error(this.kind+' no té cap atac '+key);
    const action=this.kit.actions[key];
    this.action=key;this.pounceContactAt=-Infinity;this.motion=undefined;this.opening=undefined;this.breathRecoverUntil=0;
    this.history=[...this.history,key].slice(-3);
    if(this.major)this.variant=!this.variant;
    this.script=action(this);
    this.wait=0;this.condition=null;
    this.e.vx=0;
  }

  private pick(){
    if(this.special.busy){this.idle=Math.max(this.idle,.08);return}
    const options=this.kit.options(this);
    if(this.pace){
      const {p}=this.a,[left,right]=this.arena;
      const eligible=options.filter(key=>key!=='summon'||(
        this.kind==='SpiderQueen'
          ? this.a.enemies.filter(e=>!e.dead&&!e.spec.boss&&e.spec.sheet==='spider').length<4
          : this.a.enemies.filter(e=>!e.dead&&e.summoner===this.e).length<3
      ));
      const situation=observeAttack(this.e,p,{left,right,floor:this.floor,
        clear:(...line)=>this.a.tiles.clear(...line)});
      this.begin(adaptiveAttack(this.kind,eligible.length?eligible:options,this.history,situation,this.random(),this.distinct));
      return;
    }
    const recent=this.history.slice(-2);
    let pool=options.filter(key=>!recent.includes(key));
    if(!pool.length)pool=options.filter(key=>key!==this.action);
    if(!pool.length)pool=options;
    const distance=Math.abs(this.a.p.cx-this.e.cx);
    const weights=pool.map(key=>{
      const far=/shot|shoot|beam|orb|rain|spike|summon|web|cast|breath/.test(key);
      const near=/swipe|slam|combo|slash|bite|smash/.test(key);
      return (far&&distance>200)||(near&&distance<155)?2:1;
    });
    let r=this.random()*weights.reduce((sum,w)=>sum+w,0);
    let i=0;
    while(i<pool.length-1&&r>=weights[i])r-=weights[i++];
    this.begin(pool[i]);
  }

  private changePhase(phase:number){
    this.visualPhase=phase;this.motion=undefined;this.opening=undefined;
    this.phaseChange=.95;
    this.castUntil=this.landUntil=this.recoverUntil=this.breathRecoverUntil=0;
    this.script=this.condition=null;
    this.wait=this.tele=this.swing=0;
    this.e.vx=this.e.vy=0;
    this.e.enter('idle',0);
    this.idle=1;
    // Retain move history through a phase change; only hostile effects are cleared.
    for(const shot of this.a.shots)if(shot.hostile)shot.active=false;
    this.a.hazards.length=0;
    this.a.cues.push('boss');
  }

  private advance(dt:number){
    if(this.major){
      const phase=this.phase();
      if(this.visualPhase!==phase)this.changePhase(phase);
      if(this.phaseChange>0){this.phaseChange=Math.max(0,this.phaseChange-dt);return}
    }
    this.tele=Math.max(0,this.tele-dt);
    this.swing=Math.max(0,this.swing-dt);
    if(!this.script){
      this.kit.idle(this,dt);
      this.idle-=dt;
      if(this.idle<=0)this.pick();
      return;
    }
    if(this.condition){
      if(!this.condition())return;
      this.condition=null;
    }
    // Consume at most one yield per tick, even for zero or overshot waits.
    this.wait-=dt;
    if(this.wait>0)return;
    const next=this.script.next();
    if(next.done){
      this.script=null;this.opening=undefined;this.auto=true;
      let rest=this.kit.rest(this);
      if(this.major){rest*=this.range(.88,1.22);this.recoverUntil=this.time+.32}
      else if(this.kind==='BlackKnight'&&this.pace?.guardOpen)this.recoverUntil=this.time+this.pace.guardOpen;
      this.idle=Math.max(rest,pacing[this.kind][1])+(this.pace?.recovery??0);
    }else if(typeof next.value==='function')this.condition=next.value;
    else this.wait=next.value;
  }

  tickScript(dt:number){
    const {tele,swing,script,alpha}=this;
    this.advance(dt);
    if(this.major){
      if(this.phaseChange<=0&&this.tele<=0){
        if(this.swing>0||this.castUntil>this.time)this.recoverUntil=this.time+.32;
        else if(this.landUntil>this.time)this.recoverUntil=this.time+.28;
      }
    }else{
      if((this.tele<=0&&tele>0&&script&&this.script)||this.swing>swing+1e-5)this.actionAt=this.time;
      if(this.alpha!==alpha)this.fadeIn=this.alpha>alpha;
    }
  }

  // Arena advances status effects first. Slow scales the actor's local clock,
  // while arena formations and their recovery continue in world time.
  step(dt:number,worldDt=dt,hold=false){
    const {e,a}=this;
    e.age+=dt;e.time+=dt;
    e.flash=Math.max(0,e.flash-dt);
    e.cool=Math.max(0,e.cool-dt);
    if(e.dead){e.prevX=e.x;e.prevY=e.y;return}
    if(!hold){this.special.tick(this,worldDt);this.tickScript(dt)}
    if(!e.flying)e.vy=Math.min(a.f.maxFall,e.vy+a.f.gravity*dt);
    const ground=e.ground;
    a.tiles.move(e,dt);
    if(this.kind==='SpiderQueen'&&this.action==='pounce'&&this.script&&this.tele<=0&&
      this.pounceContactAt===-Infinity&&!ground&&e.ground)
      this.pounceContactAt=this.time;
    const [left,right]=this.arena;
    e.x=clamp(e.x,left+4,right-e.w-4);
  }
}
