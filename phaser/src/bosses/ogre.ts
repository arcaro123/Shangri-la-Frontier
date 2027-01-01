import type {Hazard} from '../world/arena';
import type {bossPace} from './progression';
/** CapitaBoss port from assembled minibosses.py, bosses.py, boss_identity.py.
 * Generator delays and conditions follow native script semantics.
 * Seeded TS selection is reproducible, not Python random stream parity.
 */
import type {Enemy} from '../enemies/enemy';
import type {Box,Fixture} from '../core/types';
import {clamp} from '../core/types';
import {adaptiveAttack} from './adaptive';
import {observeAttack} from './attack-context';
import type {Player} from '../player/player';
import type {Tiles} from '../physics/tiles';
export type Pattern='charge'|'slam'|'swipe';
type Yield=number|(()=>boolean);
export const ogreCross={half:34,height:92,warning:1.10};
export const ogreAttackNames:Record<Pattern,string>={charge:'Embestida',slam:'Salt sísmic',swipe:'Ganxo d’arrossegament'};
type Target={cx:number;y?:number;h?:number;x?:number;w?:number;ground?:boolean;vx?:number;vy?:number};
export interface OgreEffects{
  cue?(name:'heavy'|'explode'|'trap_warning'):void;
  hazard(box:()=>Box,life:number,dmg:number,delay?:number,color?:number[],visual?:Hazard['visual']):void;
  wave(x:number,y:number,d:number,dmg:number):void;
  impact(x:number,y:number):void;
}
export class OgreController{
  script:Generator<Yield>|null=null;wait=0;condition:(()=>boolean)|null=null;
  idle=1;tele=0;tell=0;swing=0;time=0;actionAt=-Infinity;action:Pattern|null=null;history:Pattern[]=[];
  special={phase:1,cool:4.5,warning:0,rest:0,chain:0,cycle:0,zones:[] as number[]};
  private openingUntil=0;
  private openingDuration=0;
  seed:number;
  get distinct(){return !!this.pace&&this.pace.distinct!==false}
  get readableDuel(){return this.pace?.firstOgre===true}
  get exposed(){
    if(!this.readableDuel||this.e.dead||!this.openingDuration||this.time>=this.openingUntil)return;
    return clamp((this.openingUntil-this.time)/this.openingDuration,0,1);
  }
  private openGuard(seconds:number,multiplier:number){
    this.openingDuration=seconds;this.openingUntil=this.time+seconds;
    this.e.armor=false;this.e.vulnerability=multiplier;
  }
  private closeGuard(){
    this.openingDuration=0;
    this.e.armor=this.e.spec.armor;this.e.vulnerability=this.e.spec.vulnerability;
  }
  skipLedges=false;
  constructor(readonly e:Enemy,readonly f:Fixture,readonly fx:OgreEffects,readonly pace?:ReturnType<typeof bossPace>){this.seed=f.seed>>>0;this.idle=e.spec.idle??1}
  get arena():[number,number]{return this.e.spec.arena??[0,this.f.width]}
  phase(){const {hp,maxHp}=this.e;return hp>maxHp*.66?1:hp>maxHp*.33?2:3}
  face(p:{cx:number}){this.e.face=p.cx>this.e.cx?1:-1}
  begin(kind:Pattern,p:{cx:number}){
    this.action=kind;this.history=[...this.history,kind].slice(-3);
    this.script=this.pattern(kind,p);this.condition=null;this.wait=0;this.e.vx=0;
  }
  private warning(t:number){this.tele=Math.max(.53,t)+(this.pace?.warning??0);this.e.enter('windup',this.pace?this.tele:t);this.tell=this.tele;return this.tele}
  private *pattern(kind:Pattern,p:{cx:number}):Generator<Yield>{
    const e=this.e;
    if(kind==='swipe'){
      if(this.distinct){
        // The Captain drags his hook low then heaves it up in a single,
        // committed swing. Jump over the sweep or roll through his back.
        this.face(p);
        const dir=e.face,w=136,tell=this.warning(.68);
        const x=e.cx+(dir>0?0:-w),y=e.y+e.h-36;
        this.fx.hazard(()=>({x,y,w,h:36}),.24,e.spec.dmg,tell,[231,173,110],'hook-sweep');
        yield tell;
        e.enter('attack',.27);this.swing=.27;this.fx.cue?.('heavy');
        yield .24;
        const exposed=this.pace?.rematch ? .37 : .56;
        this.openGuard(exposed,1.22);e.enter('dizzy',exposed);
        yield exposed;this.closeGuard();e.enter('idle',0);
        return;
      }
      const repetitions=e.hp<e.maxHp*(this.pace?.rematch ? .66 : .5)&&this.pace?.chain!==false?3:2;
      for(let i=0;i<repetitions;i++){
        this.face(p);yield this.warning(.42);
        e.enter('attack',.2);e.vx=e.face*(this.pace?.rematch&&this.phase()>=2?500:440);this.swing=.2;this.fx.cue?.('heavy');
        this.fx.hazard(()=>({x:e.cx+(e.face>0?0:-96),y:e.y+e.h-74,w:96,h:70}),.18,e.spec.dmg);
        yield .2;e.vx=0;yield this.pace?.rematch&&this.phase()>=2 ? .12 : .18;
      }
      e.enter('idle',0);yield .25;
    }else if(kind==='charge'){
      this.face(p);yield this.warning(.65);
      e.enter('charge',0);e.vx=e.face*480;this.fx.cue?.('heavy');
      const start=this.time,[lo,hi]=this.arena,t=this.f.tile;
      yield ()=>!!e.hitWall||this.time>start+1.2||e.cx<lo+3*t-40||e.cx>hi-3*t+40;
      const exposed=this.pace?.rematch&&this.phase()>=2 ? 1.05 : 1.3;
      e.vx=0;e.enter('dizzy',exposed);this.openGuard(exposed,1.6);
      this.fx.impact(e.cx+e.face*30,e.cy);yield exposed;
      e.enter('idle',0);
      if(this.readableDuel)this.closeGuard();
      else{e.armor=true;e.vulnerability=1}
    }else{
      // Commit to the aim when the first ogre shows the wind-up. The
      // rematch keeps the original later aim and faster recovery.
      const aim=p.cx;
      this.face(p);yield this.warning(.45);
      e.enter('leap',0);e.vy=-720;e.vx=clamp(((this.readableDuel?aim:p.cx)-e.cx)/.8,-440,440);e.ground=false;
      yield .15;yield ()=>e.ground;
      e.vx=0;e.enter('land_attack',.6);this.fx.cue?.('explode');this.fx.impact(e.cx,e.y+e.h);
      for(const direction of [-1,1])this.fx.wave(e.cx+direction*e.w*.45,e.y+e.h-14,direction,e.spec.dmg);
      if(this.readableDuel){
        // Give the outgoing shockwaves a head start, then open a brief
        // melee window in the centre where the waves already passed.
        yield .20;
        this.openGuard(.40,1.32);e.enter('dizzy',.40);yield .40;
        this.closeGuard();
      }else yield .6;
      e.enter('idle',0);
    }
  }
  private pick(p:Target,tiles?:Tiles){
    const all:Pattern[]=['charge','slam','swipe'];
    const distance=Math.abs(p.cx-this.e.cx);
    // Reproducible selector, not shared with cosmetic random numbers.
    this.seed=(Math.imul(this.seed,1664525)+1013904223)>>>0;
    const draw=this.seed/4294967296;
    if(this.pace){
      const [left,right]=this.arena;
      const situation=p.x!==undefined&&p.w!==undefined&&p.y!==undefined&&p.h!==undefined
        ?observeAttack(this.e,{...p,x:p.x,w:p.w,y:p.y,h:p.h},{left,right,floor:this.f.floor,clear:tiles?(...line)=>tiles.clear(...line):undefined})
        :{distance,playerAirborne:p.ground===false&&(p.y??this.f.floor)+(p.h??0)<this.f.floor-54,
          nearWall:Math.min(this.e.x-left,right-this.e.x-this.e.w)<90};
      this.begin(adaptiveAttack('CapitaBoss',all,this.history,situation,draw),p);
      return;
    }
    const options=all.filter(a=>!this.history.slice(-2).includes(a));
    const pool=options.length?options:all.filter(a=>a!==this.history.at(-1));
    const weights=pool.map(a=>a!=='charge'&&distance<155?2:1);
    let r=draw*weights.reduce((a,b)=>a+b,0),i=0;
    while(i<pool.length-1&&r>=weights[i])r-=weights[i++];
    this.begin(pool[i],p);
  }
  get busy(){const s=this.special;return s.phase===this.phase()&&(s.warning>0||s.rest>0||s.chain>0)}
  tickScript(dt:number,p:Target,choose=true,tiles?:Tiles){
    const before=this.tele,oldSwing=this.swing,oldScript=this.script;
    this.advanceScript(dt,p,choose,tiles);
    if(this.tele<=0&&before>0&&oldScript&&this.script||this.swing>oldSwing+1e-5)this.actionAt=this.time;
  }
  private advanceScript(dt:number,p:Target,choose=true,tiles?:Tiles){
    this.time+=dt;this.tele=Math.max(0,this.tele-dt);this.swing=Math.max(0,this.swing-dt);
    if(!this.script){
      if(!choose)return;
      this.face(p);this.e.vx=Math.abs(p.cx-this.e.cx)>120?this.e.face*85:0;
      this.idle-=dt;
      if(this.idle<=0){if(this.busy)this.idle=Math.max(this.idle,.08);else this.pick(p,tiles)}
      return;
    }
    if(this.condition){if(this.condition())this.condition=null;else return}
    this.wait-=dt;if(this.wait>0)return;
    const next=this.script.next();
    if(next.done){this.script=null;this.idle=Math.max(this.e.hp>this.e.maxHp*.5?.9:.55,.85)+(this.pace?.recovery??0);return}
    if(typeof next.value==='function')this.condition=next.value;else this.wait=next.value;
  }
  // CapitaBoss cross formation. Fracture 5 also enables it in phase one.
  zonePositions(px:number,chain:number,cycle:number){
    const [left,right]=this.arena,lo=left+48,hi=right-48,span=hi-lo,w=ogreCross.half;
    if(span<200)return [];
    const center=clamp(px,lo,hi),bx=clamp(this.e.cx,lo,hi);
    let pos=chain?[center-85,center+85]:[bx-130,bx+130];
    if(cycle%2&&!chain)pos=pos.map(x=>lo+hi-x);
    const out:number[]=[];
    for(const x of pos)if(lo<=x&&x<=hi&&out.every(a=>Math.abs(a-x)>2*w+8))out.push(x);
    while(out.length*2*w>.62*span)out.pop();
    while(out.length){const ordered=[...out].sort((a,b)=>a-b);const gaps=[ordered[0]-w-lo,hi-ordered[ordered.length-1]-w,...ordered.slice(1).map((x,i)=>x-ordered[i]-2*w)];if(Math.max(...gaps)>=64)break;out.pop()}
    return out;
  }
  tickSpecial(dt:number,p:Player,tiles:Tiles){
    const s=this.special,phase=this.phase();
    if(s.phase!==phase)Object.assign(s,{phase,cool:2.6,warning:0,zones:[],chain:0,rest:0});
    if(phase===1&&(this.f.fracture??0)<5)return;
    if(s.rest>0){s.rest=Math.max(0,s.rest-dt);return}
    if(s.warning>0){
      s.warning=Math.max(0,s.warning-dt);if(s.warning>0)return;
      const y=this.f.floor;
      for(const x of s.zones)this.fx.impact(x,y-20);
      if(s.zones.some(x=>Math.abs(p.cx-x)<ogreCross.half&&y-ogreCross.height<p.cy&&p.cy<y+4&&tiles.clear(x,y-32,p.cx,p.cy)))p.damage((10+phase*2)/12,this.e.cx);
      s.zones=[];this.idle=Math.max(this.idle,.65);
      if((phase===3&&this.pace?.chain!==false||((this.f.fracture??0)>=5&&phase>=2))&&!s.chain){s.chain=1;s.cool=.65}
      else{s.chain=0;s.rest=1.5;s.cool=5.5;s.cycle++}
      return;
    }
    s.cool-=dt;
    if(s.cool>0||this.script||this.tele>0||this.swing>0)return;
    s.zones=this.zonePositions(p.cx,s.chain,s.cycle);
    if(!s.zones.length){s.chain=0;s.cool=2;return}
    s.warning=ogreCross.warning+(this.pace?.warning??0);this.fx.cue?.('trap_warning');
  }
  step(dt:number,p:Player,tiles:Tiles,worldDt=dt,hold=false){
    const e=this.e;
    e.age+=dt;e.time+=dt;e.flash=Math.max(0,e.flash-dt);
    e.cool=Math.max(0,e.cool-dt);
    if(e.dead){e.prevX=e.x;e.prevY=e.y;return}
    if(hold)this.time+=dt;
    else{this.tickSpecial(worldDt,p,tiles);this.tickScript(dt,p,true,tiles)}
    e.vy=Math.min(this.f.maxFall,e.vy+this.f.gravity*dt);tiles.move(e,dt,this.skipLedges);
    const [left,right]=this.arena;e.x=clamp(e.x,left+4,right-e.w-4);

  }
}
