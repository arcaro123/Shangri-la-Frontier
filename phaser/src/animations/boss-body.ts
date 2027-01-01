import {clamp} from '../core/types';
import type {MotionBeat} from '../bosses/motion-beats';

export interface BossBodyInput {
  sheet:string;time:number;face:number;vx:number;vy:number;ground:boolean;flying:boolean;
  tele:number;tell:number;swing:number;dead:boolean;phaseChange?:number;action?:string|null;
  role?:string;cell?:number;motion?:MotionBeat;recoverUntil?:number;
}
export interface BossBodyPose {trail:number;step:number;impact:number}
export const stillBody:Readonly<BossBodyPose>=Object.freeze({trail:0,step:0,impact:0});
const sat=(x:number)=>clamp(x,0,1);
const pop=(x:number)=>x<.14?Math.sin(sat(x/.14)*Math.PI/2):Math.pow(1-sat((x-.14)/.86),1.6);

/** Particle clocks only. Neither stance nor silhouette is a rigid transform. */
export function bossBody(s:BossBodyInput,reduced=false):BossBodyPose{
  if(reduced||s.dead||(s.phaseChange??0)>0)return {...stillBody};
  const d=s.sheet==='dragon',k=s.sheet==='king';
  const speed=sat(Math.abs(s.vx)/(d?160:k?215:135));
  const a={...stillBody},walk=(s.cell??Math.floor(s.time*15))%24;
  if(s.ground)a.step=(1-sat(Math.min(walk%12,12-walk%12)/3))*speed;
  else if(k)a.trail=.36*sat((Math.hypot(s.vx,s.vy)-38)/158);
  else if(d)a.trail=.36*sat(Math.abs(s.vy)/540);
  const beat=s.motion,q=beat?sat((s.time-beat.start)/beat.duration):1;
  if(beat&&q<1){
    if(beat.kind==='suspend')a.trail*=1-q;
    if(beat.kind==='plunge')a.trail=.96;
    if(beat.kind==='strike')a.trail=pop(q)*.40;
    if(beat.kind==='impact'){a.impact=1-q;a.trail=0;}
  }
  return a;
}

/** Give aerial attacks headroom, without pulling the runner below the HUD. */
export function aerialHeadroom(playerX:number,playerFeet:number,top:number,bossX:number,bossTop:number,reduced=false){
  if(reduced||Math.abs(playerX-bossX)>420)return 0;
  const weight=sat((420-Math.abs(playerX-bossX))/160);
  const maxLift=Math.max(0,314-(playerFeet-top));
  return Math.min(87,maxLift,Math.max(0,top+42-bossTop))*weight;
}
