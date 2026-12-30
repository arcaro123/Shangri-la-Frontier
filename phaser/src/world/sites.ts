import type Phaser from 'phaser';
import type {Enemy} from '../enemies/enemy';
import type {Arena} from './arena';
import {paintAid,paintLegacySite,paintThreat} from '../rendering/route-site-art';
import {prefs} from '../ui/preferences';
import type {Region} from './region';

export type SceneKind='fumes'|'vent'|'spores'|'frost'|'shatter'|'hex'|'bolt'|'tide'|'restorative'|'focus'|'supply';
export interface Site{
  mechanic?:SceneKind;
  key:string;theme:string;x:number;y:number;delay:number;
  name:string;warning:number;active:number;open:number;
  color:[number,number,number];slow:number;reward:number;
}
type Phase='dormant'|'warning'|'active'|'open'|'rest';
type State=Site & {phase:Phase;t:number;claimed:boolean;hit:boolean;enemyHits?:WeakSet<Enemy>};
type Result={speed:number;message?:string;reward?:number;duration?:number};
const radius=68;
const sceneInfo={
  fumes:[57,44,.68,0xacc367],vent:[42,96,.86,0xe9a565],spores:[69,54,.59,0xb8a76a],
  frost:[69,19,.49,0x99deff],shatter:[47,92,.94,0xcca6f3],hex:[56,59,.85,0xd37fbb],
  bolt:[70,43,.83,0xea956d],tide:[71,26,.59,0x85ced8]
} as const;
const risky=(kind:SceneKind):kind is keyof typeof sceneInfo=>Object.hasOwn(sceneInfo,kind);

const next={warning:'active',active:'open',open:'rest',rest:'warning'} as const;

/** biome_dynamic.tick runs before player movement. Only the first activation
 * depends on proximity. The running cycles freeze during sealed fights. */
export class Sites{
  readonly states:State[];
  private readonly regionId:number;
  constructor(r:Region,private readonly fracture:number,free=false){
    this.regionId=r.id;
    const all=r.sites??[];
    // Keep indexes of existing snapshots (new sites were appended).
    this.states=(all.some(s=>s.mechanic)?all:all.slice(0,fracture>=4?3:2)).map(s=>({
      ...s,...(free&&s.mechanic==='supply'?{mechanic:'restorative' as const,name:'Fongs curatius'}:{}),
      phase:'dormant',t:0,claimed:false,hit:false
    }));
  }

  step(a:Arena,dt:number,locked:boolean):Result{
    const p=a.p,result:Result={speed:1};
    if(locked||p.hp<=0)return result;
    for(const s of this.states){
      if(s.mechanic){this.scene(s,s.mechanic,a,dt,result);continue}
      const dx=Math.abs(p.cx-s.x);
      const level=Math.abs(p.cy-s.y+32)<84;
      const nearby=level&&dx<270&&a.tiles.clear(s.x,s.y-19,p.cx,p.cy);
      if(s.phase==='dormant'){
        if(nearby){
          s.delay-=dt;
          if(s.delay<=0){
            s.phase='warning';s.t=s.warning;s.hit=false;
            if(this.regionId===6){a.cues.push('trap_warning');result.message='La fornal s’encén · Salta o esquiva';result.duration=2}
          }
        }
        continue;
      }
      s.t-=dt;
      if(s.t<=0){
        if(s.phase==='rest'&&!nearby){s.phase='dormant';s.delay=.12;continue}
        s.phase=next[s.phase];
        s.t=s.phase==='rest'?9:s[s.phase];
        if(s.phase==='warning'){
          s.hit=false;
          if(this.regionId===6){a.cues.push('trap_warning');result.message='La fornal s’encén · Salta o esquiva';result.duration=2}
        }
        if(s.phase==='active'&&this.fracture>=4)s.t*=1.25;
      }
      if(s.phase!=='active')s.enemyHits=undefined;
      const isForn=this.regionId===6;
      if(s.phase==='active'&&isForn&&dx<310&&Math.abs(p.cy-s.y)<180){
        const hit=s.enemyHits??=new WeakSet();
        a.sceneryHit?.({x:s.x-50,y:s.y-47,w:100,h:47},1.2*(a.f?.unit??1),s.x,s.y-19,e=>{
          if(hit.has(e))return false;
          hit.add(e);return true;
        });
      }
      if(!level)continue;
      if(s.phase==='active'&&dx<radius&&p.roll<=0){
        result.speed=Math.min(result.speed,s.slow);
        if(isForn&&dx<50&&s.y-(p.y+p.h)<48&&s.y-(p.y+p.h)>=-6&&
          a.tiles.clear(s.x,s.y-19,p.cx,p.cy)&&!s.hit&&p.damage(1.2,s.x)){
          s.hit=true;a.cues.push(p.hp<=0?'die':'hurt');
        }
      } else if(!isForn&&s.phase==='open'&&dx<40&&!s.claimed){
        s.claimed=true;result.reward=s.reward;
      }
    }
    return result;
  }

  private scene(s:State,kind:SceneKind,a:Arena,dt:number,result:Result){
    const p=a.p,dx=Math.abs(p.cx-s.x),feet=p.y+p.h,dy=s.y-feet;
    const near=dx<=290&&Math.abs(dy)<=130;
    if(!near&&(s.phase==='dormant'||!risky(kind)))return;
    const visible=near&&a.tiles.clear(s.x,s.y-22,p.cx,p.cy);
    if(!risky(kind)){
      if(s.claimed||!visible||dx>36||Math.abs(dy)>42)return;
      // Leave useful supplies in place until the player actually needs them.
      if(kind==='restorative'&&p.hp>=p.maxHp||kind==='focus'&&!a.skills.cooldowns.some(cd=>cd>.25)||
         kind==='supply'&&p.flasks>=p.maxFlasks)return;
      s.claimed=true;
      result.reward=(result.reward??0)+s.reward;
      if(kind==='restorative')p.hp=Math.min(p.maxHp,p.hp+Math.round(p.maxHp*.14));
      else if(kind==='focus')a.skills.refund(2.4,true);
      else p.flasks=Math.min(p.maxFlasks,p.flasks+1);
      const detail=kind==='restorative'?'Vida recuperada':kind==='focus'?'Habilitats recarregades':'Flascó reposat';
      result.message=s.name+' · '+detail+' · +'+s.reward+' brases';result.duration=2.4;
      return;
    }
    const [range,height,damage]=sceneInfo[kind];
    const start=()=>{
      s.phase='warning';s.t=s.warning;s.hit=false;s.enemyHits=undefined;a.cues.push('trap_warning');
      if(!result.message){result.message='Perill · '+s.name+' · Salta o esquiva';result.duration=2}
    };
    if(s.phase==='dormant'){
      if(visible&&dx<206&&Math.abs(dy)<80){s.delay-=dt;if(s.delay<=0)start()}
      return;
    }
    s.t-=dt;
    if(s.t<=0){
      if(s.phase==='warning'){s.phase='active';s.t=s.active*(this.fracture>=4?1.18:1)}
      else if(s.phase==='active'){s.phase='open';s.t=s.open}
      else if(s.phase==='open'){s.phase='rest';s.t=12}
      else if(visible&&dx<170){start()}
      else {s.phase='dormant';s.delay=.12}
    }
    if(s.phase==='active'){
      const hit=s.enemyHits??=new WeakSet();
      a.sceneryHit?.({x:s.x-range,y:s.y-height,w:range*2,h:height+9},damage*(a.f?.unit??1),s.x,s.y-19,e=>{
        if(hit.has(e))return false;
        hit.add(e);return true;
      });
    }
    if(!visible)return;
    if(s.phase!=='active'||dx>=range||dy< -9||dy>=height||p.roll>0)return;
    result.speed=Math.min(result.speed,s.slow);
    if(!s.hit&&p.damage(damage,s.x)){
      s.hit=true;a.cues.push(p.hp<=0?'die':'hurt');
      if(kind==='hex')for(let i=0;i<2;i++)a.skills.cooldowns[i]+=.65;
    }
  }

  aidHint(a:Arena){
    const p=a.p;
    const s=this.states.find(s=>!s.claimed&&s.mechanic&&!risky(s.mechanic)&&
      Math.abs(p.cx-s.x)<77&&Math.abs(p.y+p.h-s.y)<42&&a.tiles.clear(s.x,s.y-22,p.cx,p.cy));
    if(!s){
      const seam=this.states.find(h=>!h.mechanic&&h.theme==='mines'&&
        Math.abs(p.cx-h.x)<105&&Math.abs(p.y+p.h-h.y)<66&&a.tiles.clear(h.x,h.y-19,p.cx,p.cy));
      if(seam?.phase==='warning'||seam?.phase==='active')
        return 'Veta sepultada · El vapor et frena; espera que s’aturi';
      if(seam?.phase==='open'&&!seam.claimed)return 'Veta oberta · Apropa’t per recollir brases';
      return '';
    }
    if(s.mechanic==='restorative')return p.hp>=p.maxHp?'Remei de camp · Es reserva fins que perdis vida':'Remei de camp · Apropa’t per recuperar vida';
    if(s.mechanic==='focus')return 'Recàrrega · Apropa’t si tens habilitats en espera';
    return 'Provisions · Reposa un flascó si te’n falta';
  }

  private drawScene(g:Phaser.GameObjects.Graphics,s:State,kind:SceneKind,time:number){
    if(!risky(kind)){paintAid(g,s,kind,time);return;}
    const [span,height,,color]=sceneInfo[kind];
    paintThreat(g,s,kind,time,span,height,color);
  }

  draw(g:Phaser.GameObjects.Graphics,left:number,top:number,time:number){
    const t=prefs.reduceMotion?0:time;
    for(const s of this.states){
      const {x,y}=s;
      if(x<=left-100||x>=left+740||y<=top-80||y>=top+480)continue;
      if(s.mechanic)this.drawScene(g,s,s.mechanic,t);
      else paintLegacySite(g,s,t,radius);
    }
  }
}
