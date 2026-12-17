import {Fixture,clamp} from '../core/types';
import {Player} from '../player/player';
import {Enemy} from '../enemies/enemy';
import type {OgreController} from '../bosses/ogre';
export type Pose={sheet:string;index:number;anchor:[number,number];scale:number};
function pose(f:Fixture,name:string,role:string,index:number,height:number):Pose{
  let key=name+'_'+role;const geo=f.geometry[name];
  if(!f.art[key])key=name+'_idle';
  const n=f.art[key]??1;
  return {sheet:key,index:clamp(index|0,0,n-1),anchor:[geo.x/128,geo.y/128],scale:Math.max(1,Math.floor(128*height/geo.height))/128}
}
export function playerPose(f:Fixture,p:Player):Pose{
  const a=p.attack,h=f.player.artHeight;
  if(p.hp<=0)return pose(f,'player','death',12,h);
  if(p.roll>0)return pose(f,'player','roll',Math.floor((1-p.roll/.34)*(f.clips.player.roll??1)),h);
  if(p.stun>0||p.visual.hurt>0)return pose(f,'player','hurt',Math.floor((1-Math.max(p.stun,p.visual.hurt)/.28)*f.clips.player.hurt),h);
  if(p.healT>0)return pose(f,'player','heal',Math.floor(p.healT/.6*f.clips.player.heal),h);
  if(a){
    const w=a.weapon,clip=w.clip?'player_atac_'+w.clip:'',t=a.t,stage=t<w.startup?0:t<w.startup+w.active?1:2;
    const q=stage===0?t/w.startup:stage===1?(t-w.startup)/w.active:(t-w.startup-w.active)/(w.recovery*(a.last?1.4:1));
    if(clip&&f.art[clip]){
      let first=0,contact=7,recovery=9,last=f.art[clip]-1;
      if(w.id==='escut'){contact=2;recovery=7}
      if(w.clip?.startsWith('magia')){contact=4;recovery=6}
      if(w.id==='espasa'||w.id==='daga'||w.id==='katana'){[first,contact,recovery,last]=[[0,1,3,3],[4,5,7,7],[8,9,11,12]][a.combo%3]}
      const idx=stage===0?first+Math.floor(clamp(q,0,.9999)*(contact-first)):stage===1?contact+Math.floor(clamp(q,0,.9999)*(recovery-contact)):recovery+Math.floor(clamp(q,0,.9999)*(last-recovery+1));
      return {sheet:clip,index:clamp(idx,0,f.art[clip]-1),anchor:[53/128,110/128],scale:Math.max(1,Math.floor(128*h/85))/128}
    }
    if(w.kind==='melee'&&w.style!=='whip'){
      const i=stage===0?Math.floor(q*3):stage===1?3+Math.floor(q*2):5+Math.floor(q*(f.clips.player.heavy-5));
      return pose(f,'player','heavy',i,h);
    }
    const path=w.style==='whip'?[[0,5],[6,9],[9,12]]:
      w.proj==='dagger'?[[0,4],[6,8],[8,12]]:[[0,2],[6,6],[6,12]];
    const [lo,hi]=path[stage];
    return pose(f,'player','light',Math.floor(lo+(hi-lo)*clamp(q,0,1)+.5),h);
  }
  if(p.throwT>0)return pose(f,'player','light',8+Math.floor(clamp(1-p.throwT/Math.max(.2,p.throwDuration),0,.9999)*5),h);
  if(p.slam&&!p.ground)return pose(f,'player','jump',10+Math.min(2,Math.floor(p.slamAge/.035)),h);
  if(p.slamRecovery>0&&p.ground)return pose(f,'player','jump',Math.floor(p.slamRecovery/.16*3-.0001),h);
  const motion=p.visual.sample(p,f.clips.player);return pose(f,'player',motion.role,motion.index,h)
}
export function enemyFacing(e:Enemy,pose:Pose){const age=e.time-e.shotAt;return e.spec.sheet==='archer'&&pose.sheet==='archer_attack'&&e.state==='idle'&&age>=0&&age<.42?e.shotFace:e.face}
export function enemyAlpha(f:Fixture,e:Enemy){
  if(!e.dead)return 1;
  // impact_polish.ArcherDefeat holds its last authored cell before fading.
  const archer=e.spec.sheet==='archer';
  const duration=f.clips[e.spec.sheet].death/14;
  const fade=archer?1-(e.age-duration-.65)/.6:(duration+.5-e.age)*2;
  return Math.floor(clamp(fade,0,1)*255)/255;
}
export function enemyPose(f:Fixture,e:Enemy,boss?:OgreController):Pose{
  const n=e.spec.sheet,h=e.spec.artHeight,c=f.clips[n];
  if(e.state==='bones'){const q=e.timer>.55?clamp((3.5-e.timer)/.75,0,1):clamp(e.timer/.55,0,1);return pose(f,n,'death',Math.floor(q*c.death),h)}
  if(e.dead)return pose(f,n,'death',Math.floor(e.age*14),h);
  if(boss){
    // Native AU.track subtracts the absolute entry timestamp rather than
    // accumulating delta time; the two round differently at cell boundaries.
    const stateAge=e.visualStateAt===null?e.age:Math.max(0,e.time-e.visualStateAt);
    const idx=(count:number,q:number)=>Math.min(count-1,Math.floor(clamp(q,0,.999999)*count));
    const tele=Math.max(boss.tele,boss.special.warning),cut=Math.min(c.attack-1,6);
    if(e.state==='leap'||e.state==='land_attack'||e.state==='windup'&&boss.action==='slam'){
      const i=e.state==='windup'?idx(4,1-boss.tele/Math.max(.01,boss.tell)):e.state==='leap'?4+idx(Math.max(1,c.special-8),stateAge/.7):c.special-4+idx(4,stateAge/.6);
      return pose(f,n,'special',i,h)
    }
    if(tele>0)return pose(f,n,'attack',idx(cut,1-tele/Math.max(tele,boss.tell,boss.special.warning>0?1.10:0)),h);
    const hurtUntil=e.hurtUntil;
    const absoluteTime=boss.time+(e.spec.initialTime??0);
    if(hurtUntil>absoluteTime&&boss.swing<=0&&!['charge','leap','land_attack'].includes(e.state))return pose(f,n,'hurt',idx(c.hurt,1-(hurtUntil-absoluteTime)/.28),h);
    if(e.state==='dizzy')return pose(f,n,'hurt',Math.min(c.hurt-1,Math.floor(stateAge*14)),h);
    if(e.state==='charge')return pose(f,n,'attack',cut+idx(c.attack-cut,(stateAge/.8)%1),h);
    const actionAge=boss.time-boss.actionAt;
    if(boss.swing>0||actionAge>=0&&actionAge<.45)return pose(f,n,'attack',cut+idx(c.attack-cut,Math.max(0,actionAge)/.45),h);
    const role=Math.abs(e.vx)>6?'walk':'idle';return pose(f,n,role,Math.floor(absoluteTime*(role==='walk'?12:7))%c[role],h);
  }
  const active=e.state==='windup'||e.state==='attack';
  if((e.flash>0||e.hurtUntil>e.time)&&(!active||e.stun>0)){
    const age=e.hurtUntil>e.time?.28-(e.hurtUntil-e.time):Math.max(0,.12-e.flash);
    return pose(f,n,'hurt',Math.floor(clamp(age/.28,0,.999999)*c.hurt),h);
  }
  const elapsed=e.visualStateAt===null?e.age:Math.max(0,e.time-e.visualStateAt);
  const progress=(fallback:number)=>clamp(e.timer>0&&e.visualDuration>.011?1-e.timer/e.visualDuration:elapsed/Math.max(.01,fallback),0,1);
  if(n==='archer'){
    if(e.state==='windup')return pose(f,n,'attack',Math.min(3,Math.floor(progress(.55)*4)),h);
    const shot=e.time-e.shotAt;
    if(e.state==='idle'&&shot>=0&&shot<.42)return pose(f,n,'attack',4+Math.floor(shot/.42*9),h);
  }
  const cut=Math.min(c.attack-1,6);
  if(e.state==='windup')return pose(f,n,'attack',Math.min(cut-1,Math.floor(progress(.55)*cut)),h);
  if(e.state==='recover'){const start=Math.max(0,c.attack-4);return pose(f,n,'attack',Math.min(c.attack-1,start+Math.floor(progress(.45)*(c.attack-start))),h)}
  if(e.state==='attack'){const end=n==='bat'?c.attack:Math.max(cut+1,c.attack-3);return pose(f,n,'attack',Math.min(end-1,cut+Math.floor(progress(n==='bat'?.6:n==='skeleton'?.16:.4)*(end-cut))),h)}
  const moving=e.flying?Math.hypot(e.vx,e.vy)>6:Math.abs(e.vx)>6;
  const hovering=n==='bat'&&e.flying&&e.flightPhase!==null&&e.stun<=0;
  if(e.state==='return'||e.state==='idle'&&(moving||hovering)){
    if(!e.flying&&e.moved!==null&&e.moved<.02&&(e.hitWall||Math.abs(e.vx)<8))
      return pose(f,n,'idle',Math.floor(e.time*7)%c.idle,h);
    const phase=e.flightPhase??e.walkPhase;
    if(phase===null)return pose(f,n,'walk',Math.floor((e.time*1.1%1)*c.walk),h);
    // Reverse the cadence when backing away, keeping the threat-facing pose.
    const q=!e.flying&&e.vx*e.face<0?(1-phase)%1:phase;
    return pose(f,n,'walk',c.walk>3?1+Math.min(c.walk-3,Math.floor(q*(c.walk-2))):Math.floor(q*c.walk),h)
  }
  return pose(f,n,'idle',Math.floor(e.time*8)%c.idle,h);
}
