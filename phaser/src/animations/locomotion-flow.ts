import {clamp} from '../core/types';

const tau=Math.PI*2;
const wrap=(v:number)=>v-Math.floor(v);
/** Within one simulation update these clocks only run forwards, including
 * across the cycle seam. Interpolate the clock, never two opaque silhouettes. */
export function presentCycle(from:number|null,to:number|null,alpha:number){
  if(from===null||to===null||!Number.isFinite(alpha)||alpha>=1)return to;
  const delta=wrap(to-from);
  if(delta>.4)return to; // A reset or teleport isn't part of a stride.
  return wrap(from+delta*clamp(alpha,0,1));
}
export type LocomotionInput={
  kind:'player'|'walker'|'flyer';
  active:boolean;ground:boolean;vx:number;vy:number;face:number;
  cycle?:number|null;landing?:number;hitWall?:number;
};
type DrawRoot={angle:number;lift:number;sy:number};
const neutral:DrawRoot={angle:0,lift:0,sy:1};
const signed=(v:number,max:number)=>clamp(v/max,-1,1);
const blend=(a:number,b:number,q:number)=>a+(b-a)*q;

export function locomotionTarget(s:LocomotionInput):DrawRoot{
  if(!s.active)return neutral;
  if(s.kind==='flyer'){
    const bank=signed(s.vx,245),pitch=signed(s.vy,360)*s.face;
    const flap=s.cycle==null?0:Math.sin(s.cycle*tau);
    return {angle:bank*2.7+pitch*2, lift:flap*.7,sy:1+flap*.009};
  }
  const grounded=s.ground;
  const pace=s.hitWall?0:signed(s.vx,s.kind==='player'?250:155);
  const step=s.cycle==null?0:(1-Math.cos(s.cycle*tau*2))/2;
  const land=grounded?clamp(s.landing??0,0,1):0;
  // The foot pivot stays on the terrain; compression happens upwards from
  // the contact edge rather than moving the whole actor below the floor.
  return {angle:pace*(grounded?(s.kind==='player'?3.2:1.55):1.6)+
      (grounded?0:signed(s.vy,700)*s.face*1.35),
    lift:0,sy:1-(s.kind==='walker'?step*.012*Math.abs(pace):0)-land*.025};
}

export class LocomotionFlow{
  private root:DrawRoot=neutral;
  sample(s:LocomotionInput,seconds:number,clear=false):DrawRoot{
    if(clear)return this.root=neutral;
    const next=locomotionTarget(s);
    const q=1-Math.exp(-clamp(seconds,0,.06)*(s.ground?40:32));
    const a=blend(this.root.angle,next.angle,q),y=blend(this.root.lift,next.lift,q),
      sy=blend(this.root.sy,next.sy,q);
    return this.root={angle:Math.abs(a)<.008?0:a,lift:s.ground?0:Math.abs(y)<.008?0:y,
      sy:Math.abs(1-sy)<.00025?1:sy};
  }
}
