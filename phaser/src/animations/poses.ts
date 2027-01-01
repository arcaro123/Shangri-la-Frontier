import {weaponGesture} from '../combat/weapon-motion';
import {presentCycle} from './locomotion-flow';
import {airStepFrame,airStepKey} from './air-step';
import {creaturePose,creatureFacing,creatureAlpha,type CreatureCadence} from './creature';
import {guardianPose} from './guardian';
import {Fixture,clamp} from '../core/types';
import {Player} from '../player/player';
import {starterHeldArt} from '../weapons/starter-held-art';
import {Enemy} from '../enemies/enemy';
import type {OgreController} from '../bosses/ogre';
export type Pose={sheet:string;index:number;anchor:[number,number];scale:number;scaleY?:number;between?:number};
function pose(f:Fixture,name:string,role:string,index:number,height:number,prefix=''):Pose{
  let key=name+'_'+role;const geo=f.geometry[name];
  if(prefix||!f.art[key])key='motion/'+prefix+key;
  if(!f.art[key])throw Error('Falta el full '+key);
  const n=f.art[key]??1;
  return {sheet:key,index:clamp(index|0,0,n-1),anchor:[geo.x/128,geo.y/128],scale:Math.max(1,Math.floor(128*height/geo.height))/128}
}
/** Pass elapsed dialogue time only during an authored social gesture. */
export function playerPose(f:Fixture,p:Player,socialAge?:number,separateWeapons=false,airStepArt=false,alpha=1):Pose{
  const a=p.attack,h=f.player.artHeight;
  if(p.hp<=0)return pose(f,'player','death',Math.floor(p.deathAge/.78*f.clips.player.death),h);
  if(socialAge!==undefined&&p.ground&&socialAge>=0&&socialAge<1)
    return pose(f,'player','social',Math.floor(socialAge*8),h);
  if(p.roll>0)return pose(f,'player','roll',Math.floor((1-p.roll/.34)*(f.clips.player.roll??1)),h);
  if(p.stun>0||p.visual.hurt>0)return pose(f,'player','hurt',Math.floor((1-Math.max(p.stun,p.visual.hurt)/.28)*f.clips.player.hurt),h);
  if(p.healT>0)return pose(f,'player','heal',Math.floor(p.healT/.6*f.clips.player.heal),h);
  if(a){
    const w=a.weapon;
    // The boss gift's own art must stay visible during the attack instead
    // of borrowing the base weapon baked into the ordinary attack sprite.
    // Shield cels are already separable, so keep their existing posture.
    const distinct=separateWeapons&&(w.guardianGift&&w.style!=='shield'||w.id==='agulla_tempesta'||!!starterHeldArt(w.id));
    const clip=w.clip&&!distinct?'player_atac_'+w.clip:'',t=a.t,stage=t<w.startup?0:t<w.startup+w.active?1:2;
    const q=stage===0?t/w.startup:stage===1?(t-w.startup)/w.active:(t-w.startup-w.active)/(w.recovery*(a.last?1.4:1));
    if(clip&&f.art[clip]){
      let first=0,contact=7,recovery=9,last=f.art[clip]-1;
      if(w.style==='shield'){contact=2;recovery=7}
      if(w.clip?.startsWith('magia')){contact=4;recovery=6}
      if(w.id==='espasa'||w.id==='daga'||w.id==='katana'){[first,contact,recovery,last]=[[0,1,3,3],[4,5,7,7],[8,9,11,12]][a.combo%3]}
      const idx=stage===0?first+Math.floor(clamp(q,0,.9999)*(contact-first)):stage===1?contact+Math.floor(clamp(q,0,.9999)*(recovery-contact)):recovery+Math.floor(clamp(q,0,.9999)*(last-recovery+1));
      return {sheet:clip,index:clamp(idx,0,f.art[clip]-1),anchor:[53/128,110/128],scale:Math.max(1,Math.floor(128*h/85))/128}
    }
    if(distinct&&weaponGesture(w)==='quick'){
      // The short blade cuts across the silhouette, rather than borrowing
      // the overhead wind-up and long return posture of the heavy weapons.
      const i=stage===0?2+Math.floor(clamp(q,0,.9999)*3):stage===1?6+Math.floor(clamp(q,0,.9999)*3):9+Math.floor(clamp(q,0,.9999)*4);
      return pose(f,'player','light',i,h);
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
  if(airStepArt&&!p.ground&&p.visual.airStep>0){
    const original=pose(f,'player','jump',4,h);
    return {...original,sheet:airStepKey,index:airStepFrame(p.visual.airStep)};
  }
  const motion=p.visual.sample(p,f.clips.player,alpha);return pose(f,'player',motion.role,motion.index,h)
}
/** Original air cells, sampled separately from player controls for a cutscene. */
export function playerFallCutPose(f:Fixture,air:number,descending:boolean){
  const phase=clamp(air,0,1.0),count=f.clips.player.jump;
  const cel=descending?Math.min(count-1,Math.floor(count*(.50+.49*phase))):
    Math.min(count-1,Math.floor(count*(.13+.39*phase)));
  return pose(f,'player','jump',cel,f.player.artHeight);
}
export function enemyFacing(e:Enemy,sample:Pose){
  return creatureFacing(e,sample.sheet.endsWith('_attack')?'attack':'');
}
export function enemyAlpha(f:Fixture,e:Enemy){
  const n=e.spec.sheet;
  if(e.spec.boss&&e.dead)return guardianPose(n,f.clips[n],{time:e.time,age:e.age,dead:true}).alpha;
  return creatureAlpha(n,f.clips[n],e);
}
export function enemyPose(f:Fixture,e:Enemy,boss?:OgreController,alpha=1,cadence?:CreatureCadence,guardBetween=false):Pose{
  const n=e.spec.sheet,c=f.clips[n];
  // Pygame tracks state entry in world time. The guardian has a separate
  // script clock, whose origin is the actor's initial world time.
  const frame=boss?guardianPose(n,c,{
    expressive:guardBetween,time:boss.time+(e.spec.initialTime??0),state:e.state,dead:e.dead,
    age:e.dead||e.visualStateAt===null?e.age:Math.max(0,e.time-e.visualStateAt),
    vx:e.vx,vy:e.vy,ground:e.ground,face:e.face,hurtUntil:e.hurtUntil,
    action:boss.action,actionAge:boss.time-boss.actionAt,swing:boss.swing,
    tele:boss.tele,tell:boss.tell,warning:boss.special.warning,
    pulse:boss.special.warning>0?1.10:0
  }):creaturePose(n,c,e,alpha===1?undefined:{
    walk:presentCycle(e.walkPhaseBefore,e.walkPhase,alpha),
    flight:presentCycle(e.flightPhaseBefore,e.flightPhase,alpha)
  },cadence);
  const prefix=e.variant?'rare_':e.ascension!==undefined?e.ascension+'_':'';
  const result=pose(f,n,frame.role,frame.index,e.spec.artHeight,prefix);
  if(boss&&'between' in frame&&typeof frame.between==='number')result.between=frame.between;
  return result;
}

/** Airborne pursuit: a programmed launch, leg fold and contact choose
 * useful limb silhouettes from the owned walk art, not a stride loop in air. */
export function enemyTraversalPose(f:Fixture,e:Enemy,jumpCel:number):Pose|undefined{
  const n=e.spec.sheet,role='walk',count=f.clips[n]?.walk??0;
  if(count<3)return;
  const prefix=e.variant?'rare_':e.ascension!==undefined?e.ascension+'_':'';
  const stem=prefix+n+'_'+role;
  if(!f.art[stem]&&!f.art['motion/'+stem])return;
  const poseSequence=[.26,.49,.59,.65,.76,.83,.94];
  return pose(f,n,role,Math.floor(count*(poseSequence[jumpCel]??.5)),e.spec.artHeight,prefix);
}

/** Resample an owned leg cycle without changing the combat clock. */
export function enemyRushStep(f:Fixture,e:Enemy,index:number,height=e.spec.artHeight):Pose|undefined{
  const n=e.spec.sheet,prefix=e.variant?'rare_':e.ascension!==undefined?e.ascension+'_':'';
  const key=prefix+n+'_walk';
  if(!f.art[key]&&!f.art['motion/'+key])return;
  return pose(f,n,'walk',index,height,prefix);
}
