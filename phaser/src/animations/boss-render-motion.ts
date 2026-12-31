import {clamp} from '../core/types';
import type {BossBodyInput} from './boss-body';
import type {XY} from './boss-rig';
import {guardFamily,guardGesture} from './guardian-performance';

type MotionInput=BossBodyInput & {state:string;actionAge:number;kind?:string};
export type RigidPose=Readonly<{x:number;y:number;angle:number}>;
const neutral:RigidPose=Object.freeze({x:0,y:0,angle:0});
const sat=(x:number)=>clamp(x,0,1);
const ease=(x:number)=>{const a=sat(x);return a*a*(3-2*a)};

/** The inked sprite cel stays at 8 FPS. These small rigid offsets move like
 * the world/camera at render cadence, with no rescaling of the original art. */
export function bossRootTarget(s:MotionInput):RigidPose{
  if(s.dead||(s.phaseChange??0)>0)return neutral;
  const dragon=s.sheet==='dragon',king=s.sheet==='king',major=dragon||king;
  const f=s.face<0?-1:1,flight=!s.ground;
  const speed=sat(Math.abs(s.vx)/150),h=clamp(s.vx/240,-1,1);
  const air=clamp(s.vy/540,-1,1);
  let x=0,y=0,angle=h*(dragon?1.8:king?2.5:2.6);
  if(flight){
    angle+=f*air*(dragon?5.5:king?2.4:5);
    y=king&&Math.abs(s.vy)<100?Math.sin(s.time*3.4)*1.8:0;
  }
  if(!major&&s.ground)angle+=Math.sin(s.time*12)*speed*.75;
  const family=guardFamily(s.kind??'');
  const authored=family&&!major;
  if(authored){
    const gesture=guardGesture(family,s.action,f,s.tele,s.tell,s.actionAge,flight);
    x+=gesture.x;y+=gesture.y;angle+=gesture.angle;
  }
  if(s.tele>0&&!authored){
    const load=ease(1-s.tele/Math.max(.01,s.tell,s.tele));
    const spell=(dragon&&s.action==='breath')||(king&&(s.action==='aimed'||s.action==='orbs'));
    const unpin=spell?ease((s.tele-.14)/.22):1;
    const gain=load*unpin;
    const posture=s.action==='leap'||s.action==='slam'||s.action==='dive'?1.0:.68;
    x-=f*(major?8:5)*gain;
    angle+=f*(dragon&&s.action==='combo'?7:-6)*gain*posture;
    y-=flight?gain*2:0;
  }
  const b=s.motion;
  const q=b?sat((s.time-b.start)/b.duration):1;
  if(b&&q<1){
    const flow=Math.sin(Math.PI*q);
    if(b.kind==='strike'){
      x+=f*flow*(b.accent%2?7:10);
      angle+=f*(b.accent%2?-4:4.7)*flow;
    }else if(b.kind==='rise'){
      angle-=f*flow*(dragon?6:3);
      if(dragon)y-=flow*3;
    }else if(b.kind==='suspend'){
      x-=f*flow*3;angle-=f*flow*4;y-=flow*2;
    }else if(b.kind==='plunge'){
      angle+=f*flow*5;x+=h*flow*4;
    }else if(b.kind==='impact'){
      const rebound=Math.sin(q*Math.PI*2)*(1-q);
      angle+=f*rebound*(dragon?3:2);
      x-=f*rebound*4;
    }
  }else if(!major&&!authored&&s.tele<=0&&s.actionAge>=0&&s.actionAge<.55){
    const drive=Math.sin(Math.PI*sat(s.actionAge/.55));
    const momentum=s.state==='charge'||s.action==='dash'?1.15:1;
    x+=f*drive*6*momentum;angle+=f*drive*4*momentum;
  }
  if(s.ground&&s.tele<=0&&(s.recoverUntil??0)>s.time&&!b&&s.swing<=0){
    const returnWeight=ease(((s.recoverUntil??0)-s.time)/.32);
    x-=f*returnWeight*(major?3:2);angle-=f*returnWeight*(major?2.2:1.5);
  }
  return {x,y,angle};
}

export class BossRootFlow{
  private current:RigidPose=neutral;
  sample(target:RigidPose,seconds:number,locked=false):RigidPose{
    // At a muzzle/hand release, the visual attachment point and simulation
    // are both the unchanged original socket. No draggable delay here.
    if(locked)return this.current=neutral;
    const t=1-Math.exp(-Math.max(0,Math.min(.075,seconds))*21);
    const from=this.current;
    return this.current={x:from.x+(target.x-from.x)*t,y:from.y+(target.y-from.y)*t,
      angle:from.angle+(target.angle-from.angle)*t};
  }
}

export function rotateBossPoint([x,y]:XY,face:number,angle:number):XY{
  const a=angle*Math.PI/180,c=Math.cos(a),s=Math.sin(a),u=face<0?-x:x;
  return [u*c-y*s,u*s+y*c];
}

/** Pixel-column endpoints suffice: for this small tilt cos(theta) stays
 * positive, so each column's lowest corner is the only one that can touch. */
export function rotatedBossFoot(columns:readonly XY[],edge:number,face:number,angle:number,halfPixel:number){
  if(angle===0||!columns.length)return edge;
  const a=angle*Math.PI/180,c=Math.cos(a),s=Math.sin(a)*(face<0?-1:1);
  let bottom=-Infinity;
  for(const [x,y] of columns)bottom=Math.max(bottom,x*s+y*c);
  return bottom+Math.abs(s)*halfPixel;
}
