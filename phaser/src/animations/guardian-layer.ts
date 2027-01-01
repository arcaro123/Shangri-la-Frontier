import type {Director} from '../bosses/director';
import {GuardianFlow,guardianPose} from './guardian';
import type {Pose} from './poses';

type Layer={pose:Pose;alpha:number};
export interface GuardianFrame extends Layer{
  previous?:Layer;face:number;phase:number;
}

/** Preserve the Dragon and King's two overlapping poses in simulation time.
 * The renderer may draw a frame twice or skip one without advancing this clock.
 */
export function sampleGuardian(b:Director,flow:GuardianFlow,expressive=false):GuardianFrame{
  const {e,a}=b,n=e.spec.sheet,phase=b.phase(),c=a.f.clips[n];
  const sample=guardianPose(n,c,{
    expressive,sheet:n,motion:b.motion,time:b.time,state:e.state,age:e.age,vx:e.vx,vy:e.vy,ground:e.ground,dead:e.dead,
    face:e.face,alpha:b.alpha,fadeIn:b.fadeIn,flying:e.flying,script:!!b.script,
    tele:b.tele,tell:b.tell,swing:b.swing,action:b.action,actionAge:b.time-b.actionAt,
    warning:b.special.warning,pulse:b.special.pulse,hurtUntil:e.hurtUntil,
    phase,phaseChange:b.phaseChange,variant:b.variant,flash:e.flash,
    castUntil:b.castUntil,landUntil:b.landUntil,recoverUntil:b.recoverUntil
  },flow);
  function layer(s:{role:string;index:number;alpha:number;between?:number}):Layer{
    const sheet=b.major?'motion/'+n+'_'+phase+'_'+s.role:
      (a.f.art[n+'_'+s.role]?'':'motion/')+n+'_'+s.role;
    const geo=a.f.geometry[n];
    const pose:Pose={sheet,index:s.index,scale:1,anchor:[.5,.5],...s.between!==undefined?{between:s.between}:{}};
    if(n==='dragon'){
      pose.scale=230/144;pose.scaleY=192/120;pose.anchor[1]=1-11/120;
    }else if(n==='king'){
      pose.scale=208/144;pose.anchor[1]=.47;
    }else{
      pose.scale=Math.max(1,Math.floor(128*e.h/geo.height))/128;
      pose.anchor=[geo.x/128,geo.y/128];
    }
    return {pose,alpha:s.alpha};
  }
  return {...layer(sample),face:sample.face,phase,previous:sample.previous?layer(sample.previous):undefined};
}
