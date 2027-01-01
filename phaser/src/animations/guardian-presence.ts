import {smooth,unit,type GuardFamily} from './guardian-performance';

type Profile=Readonly<{land:number;trail:number}>;
// Heavy materials settle for a longer beat; magic leaves a longer wake.
const profiles:Record<GuardFamily,Profile>={
  ogre:{land:.31,trail:.17},golem:{land:.37,trail:.13},spider:{land:.25,trail:.09},
  ghost:{land:.24,trail:.62},knight:{land:.27,trail:.15},mage:{land:.28,trail:.44},
  dragon:{land:.39,trail:.21},king:{land:.34,trail:.52}
};
export const guardianProfile=(family:GuardFamily)=>profiles[family];
export interface GuardianPresenceInput {
  family:GuardFamily; time:number; face:number; vx:number;vy:number;
  ground:boolean; tele:number; alpha:number; dead:boolean; phaseChange:boolean;
  x:number;y:number; locked:boolean; specialPounce:boolean;
}
export interface GuardianPresenceFrame {
  landing:number; energy:number; wake:number; fade:number; heading:number; contactX:number; contactY:number;
}
const idle:GuardianPresenceFrame={landing:0,energy:0,wake:0,fade:0,heading:1,contactX:0,contactY:0};

/** A continuous, sampled visual follow-through. A teleport, death, or reduced
 * motion must not inherit a visible offset or a false touchdown from another
 * position. Absolute contact coordinates never move with the guardian. */
export class GuardianPresence {
  private last?:GuardianPresenceInput;
  private landAt=-Infinity;
  private energy=0;
  private contactX=0;
  private contactY=0;
  private wake=0;
  private heading=1;
  sample(s:GuardianPresenceInput):GuardianPresenceFrame{
    const old=this.last;this.last=s;
    const dt=old?s.time-old.time:0;
    const displaced=!!old&&Math.hypot(s.x-old.x,s.y-old.y)>Math.max(58,dt*1100);
    if(!old||old.locked||old.phaseChange||dt<0||dt>.15||displaced||s.dead||s.phaseChange||s.locked||s.specialPounce){
      this.landAt=-Infinity;this.energy=this.wake=0;
      return idle;
    }
    const p=profiles[s.family];
    if(s.ground&&!old.ground&&old.vy>75&&s.alpha>.98){
      this.landAt=s.time;
      this.energy=unit((old.vy-55)/585);
      this.contactX=s.x;this.contactY=s.y;
    }
    if(!s.ground||s.alpha<.98)this.landAt=-Infinity;
    if(Math.abs(s.vx)>22)this.heading=Math.sign(s.vx);
    const q=unit((s.time-this.landAt)/p.land);
    const carry=unit(Math.hypot(s.vx,s.vy)/410);
    const magic=s.family==='ghost'||s.family==='mage'||s.family==='king';
    const requestedWake=(magic&&!s.ground&&!s.tele?carry:0)*p.trail;
    this.wake+=(requestedWake-this.wake)*(1-Math.exp(-dt*15));
    // Teleports blend locally on both sides. Nothing travels between the ends.
    const fade=s.alpha>.04&&s.alpha<.98?(1-s.alpha)*smooth(s.alpha/.22):0;
    return {
      energy:this.energy,landing:q<1?1-q:0,wake:this.wake,fade,heading:this.heading,
      contactX:this.contactX,contactY:this.contactY
    };
  }
}
