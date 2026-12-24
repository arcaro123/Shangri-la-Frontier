import {clamp} from '../core/types';
import type {MotionBeat} from '../bosses/motion-beats';

export interface BossBodyInput {
  sheet:string;time:number;face:number;vx:number;vy:number;ground:boolean;flying:boolean;
  tele:number;tell:number;swing:number;dead:boolean;phaseChange?:number;action?:string|null;
  role?:string;cell?:number;motion?:MotionBeat;recoverUntil?:number;
}
export interface BossBodyPose {
  x:number;y:number;angle:number;sx:number;sy:number;
  trail:number;step:number;impact:number;focus:number;
}
export const stillBody:Readonly<BossBodyPose>=Object.freeze({
  x:0,y:0,angle:0,sx:1,sy:1,trail:0,step:0,impact:0,focus:0
});
const sat=(x:number)=>clamp(x,0,1);
const ease=(x:number)=>x*x*(3-2*x);
const pop=(x:number)=>x<.14?Math.sin(sat(x/.14)*Math.PI/2):Math.pow(1-sat((x-.14)/.86),1.6);

/** Real simulation velocities and authored attack beats drive the visible
 * body. All values are sprite transforms, never collision or aim offsets. */
export function bossBody(s:BossBodyInput,reduced=false):BossBodyPose{
  if(reduced||s.dead||(s.phaseChange??0)>0)return {...stillBody};
  const d=s.sheet==='dragon',k=s.sheet==='king',f=s.face<0?-1:1;
  const speed=sat(Math.abs(s.vx)/(d?160:k?215:135)),side=clamp(s.vx/175,-1,1);
  const a={...stillBody};
  const walk=(s.cell??Math.floor(s.time*15))%24;
  if(s.ground){
    const gait=Math.sin(walk/24*Math.PI*4);
    a.y=speed>0?-Math.abs(gait)*speed*(d?4:2):0;
    a.angle=side*(d?4.8:2.6)+gait*speed*(d?1.8:1);
    a.sx=1+speed*.04;a.sy=1-speed*.033+Math.abs(gait)*speed*.035;
    a.step=(1-sat(Math.min(walk%12,12-walk%12)/3))*speed;
  }else if(k){
    a.y=Math.sin(s.time*4.3)*3;
    a.angle=side*9+f*clamp(s.vy/180,-1,1)*4;
    a.sx=1+speed*.04;a.sy=1+speed*.04;
    a.trail=.36*sat((Math.hypot(s.vx,s.vy)-38)/158);
  }else if(d){
    const stretch=clamp(-s.vy/700,-1,1);
    a.angle=-f*stretch*10+side*2;
    a.sx=1-stretch*.08;a.sy=1+stretch*.10;
    a.trail=.36*sat(Math.abs(s.vy)/540);
  }
  if(s.tele>0){
    const q=ease(sat(1-s.tele/Math.max(s.tell,s.tele,.01)));
    a.focus=q;
    if(d){
      const leap=s.action==='leap',breath=s.action==='breath',rune=s.action==='crystal_rain';
      a.x=-f*q*(breath?9:leap?4:7);
      a.y=q*(leap?5:breath?0:rune?-3:3);
      a.sx=1+q*(leap?.10:breath?-.06:rune?-.05:.05);
      a.sy=1+q*(leap?-.19:breath?.10:rune?.11:-.09);
      a.angle=f*q*(breath?-11:leap?6:rune?-7:8);
    }else if(k){
      if(s.action==='dive'){
        a.angle=-f*(5+q*12);a.sx=1-q*.12;a.sy=1+q*.17;
        a.trail=Math.max(a.trail,q*.48);
      }else{
        const outward=s.action==='crown'||s.action==='orbs';
        a.x=-f*q*(outward?1:6);a.y-=q*(outward?6:1);
        a.angle=-f*q*(outward?4:10);
        a.sx=1+q*(outward?.10:-.065);a.sy=1+q*.08;
      }
    }else{
      a.x=-f*q*4;a.y=q*2;a.angle=-f*q*4;a.sx=1+q*.045;a.sy=1-q*.075;
    }
  }
  const beat=s.motion,q=beat?sat((s.time-beat.start)/beat.duration):1;
  if(beat&&q<1){
    const p=pop(q),alt=beat.accent%2?-1:1;
    switch(beat.kind){
      case 'suspend':
        a.x=-f*4;a.angle=f*8;a.sx=.89;a.sy=1.13;a.trail*=1-q;break;
      case 'plunge':
        a.angle=clamp(s.vx/145,-1,1)*26+f*9;
        a.y=0;a.sx=.89;a.sy=1.15;a.trail=.96;break;
      case 'strike':
        a.x+=f*p*(alt>0?13:9);a.sy-=p*(alt>0?.11:.06);
        a.sx+=p*.09;a.angle+=f*p*(alt>0?12:-9);a.trail=p*.40;break;
      case 'breath':
        a.x+=f*p*11;a.angle+=f*p*9;a.sx+=p*.13;a.sy-=p*.09;break;
      case 'cast':{
        const spread=s.action==='orbs'||s.action==='crown';
        a.x+=f*p*(spread?2:7);a.y-=p*(spread?8:3);
        a.sx+=p*(spread?.19:.06);a.sy+=p*(spread?.01:.10);
        a.angle+=f*p*(spread?5:10*alt);break;
      }
      case 'impact':
        a.x=0;a.angle=k?f*5*(1-q):0;a.y=k?6*(1-q):0;
        a.sx=1+(k?.19:.16)*Math.pow(1-q,2);
        a.sy=1-(k?.18:.23)*Math.pow(1-q,2);
        a.impact=1-q;a.trail=0;break;
    }
  }else if(!d&&!k&&s.swing>0){
    const hit=sat(s.swing*2.7);
    a.x+=f*5*hit;a.angle+=f*5*hit;
  }else if((s.recoverUntil??0)>s.time&&s.tele<=0&&s.swing<=0){
    const q=sat(((s.recoverUntil??s.time)-s.time)/.32);
    a.x-=f*q*(k?4:5);a.y+=q*3;a.angle-=f*q*(k?6:3);a.sy-=q*.055;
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
