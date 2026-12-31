import {bossReleaseWorld} from '../animations/boss-rig';
/** DragonBoss and KingBoss scripts from bosses.py, with the attack pools
 * installed by boss_identity.py. Director owns phase changes and recovery. */
import {approach,clamp} from '../core/types';
import {DRAGON_BREATH_RECOVERY} from './mines-dragon';
import type {BossKit,Director} from './director';

function land(b:Director,offset:number,speed:number,life:number,color:number[]){
  const {a,e}=b;
  b.landUntil=b.time+.4;
  b.markMotion('impact',.46);
  a.impact(e.cx,e.y+e.h);
  a.cues.push('explode');
  for(const d of [-1,1]){
    const wave=a.shot(e.cx+d*offset,e.y+e.h-14,d*speed,0,e.spec.dmg,160,true,34,24,life,'wave');
    if(wave)wave.color=color;
  }
}

const dragon:BossKit={
  // Campaign chooses across both families; crystal rain still unlocks
  // in phase two. Keep the legacy native comparison selector unchanged.
  options:b=>b.pace
    ? b.phase()===1?['combo','breath','leap']:['combo','breath','leap','crystal_rain']
    : b.variant?['combo','breath']:b.phase()===1?['leap']:['leap','crystal_rain'],
  rest:b=>b.phase()===1?1.1:.8,
  idle(b,dt){
    b.face();
    const {e,a}=b,speed=80+40*(b.phase()-1);
    e.vx=approach(e.vx,Math.abs(a.p.cx-e.cx)>170?e.face*speed:0,440*dt);
  },
  actions:{
    *combo(b){
      const {e,a}=b,count=b.phase()===1?2:3;
      for(let i=0;i<count;i++){
        b.face();
        yield b.warn(.5-.08*(b.phase()-1));
        b.markMotion('strike',.24,i);
        e.vx=e.face*430;
        b.swing=.2;
        a.cues.push('heavy');
        b.hazard(()=>({x:e.cx+(e.face>0?0:-200),y:e.y+6,w:200,h:72}),.18,e.spec.dmg,0,[255,200,120],e.face>0?'claw-east':'claw-west');
        yield .2;
        e.vx=0;
        yield .18;
      }
      yield .2;
    },
    *leap(b){
      const {e,a}=b;
      b.face();
      yield b.warn(.4);
      b.markMotion('rise',1.25);
      e.vy=-760;
      e.vx=clamp((a.p.cx-e.cx)/.8,-460,460);
      e.ground=false;
      yield .15;
      yield ()=>e.ground;
      e.vx=0;
      land(b,22,340,1.6,[255,150,90]);
      yield .55;
    },
    *breath(b){
      const {e,a}=b;
      b.face();
      e.vx=0;
      yield b.warn(.9);
      b.swing=.42;
      a.cues.push('magic_fire');
      const count=b.phase()===1?3:4;
      for(let i=0;i<count;i++){
        b.markMotion('breath',.24,i);
        b.castUntil=b.time+.38;
        const [x,y]=bossReleaseWorld(b)??[e.cx+e.face*64,e.cy-5];
        for(const v of [-.16,.16]){
          const fire=a.shot(x,y,e.face*360,v*230,e.spec.dmg,160,true,24,24,1.8,'bullet');
          if(fire){fire.color=b.phase()<3?[247,145,73]:[133,211,255];fire.bossFx='breath';}
        }
        yield .16;
      }
      if(b.pace?.minesDragon){
        // First let the last pair leave melee range. Then announce a
        // stationary opening, without changing damage, fire count or range.
        yield .24;
        b.breathRecoverUntil=b.time+DRAGON_BREATH_RECOVERY;
        yield DRAGON_BREATH_RECOVERY;
        b.breathRecoverUntil=0;
      }else yield .7;
    },
    *crystal_rain(b){
      yield b.warn(.7);
      b.swing=.42;
      const [lo,hi]=b.arena;
      for(const offset of [-105,0,105]){
        b.markMotion('cast',.23,offset/105+1);
        // Aim each pillar separately and lock its position during the warning.
        const x=clamp(b.a.p.cx+offset,lo+40,hi-40);
        b.hazard(()=>({x:x-26,y:b.floor-190,w:52,h:190}),.25,b.e.spec.dmg,.8,
          b.phase()<3?[222,154,92]:[128,210,255],'crystal');
        yield .28;
      }
      yield .8;
    }
  }
};

const king:BossKit={
  options:b=>b.phase()===1?['aimed','dive']:b.phase()===2?['orbs','spikes','dive']:['crown','aimed','dive','orbs'],
  rest:b=>b.phase()===1?1:b.phase()===2?.8:.55,
  idle(b,dt){
    b.face();
    const {a,e}=b,[lo,hi]=b.arena,margin=3*a.f.tile;
    const tx=clamp(a.p.cx+Math.sin(e.time*.8)*180,lo+margin,hi-margin);
    const ty=b.floor-132+Math.sin(e.time*2)*18;
    e.vx=approach(e.vx,clamp((tx-e.cx)*1.8,-220,220),520*dt);
    e.vy=approach(e.vy,clamp((ty-e.cy)*3,-220,220),420*dt);
  },
  actions:{
    *aimed(b){
      const {a,e}=b;
      e.vx=e.vy=0;
      yield b.warn(.4);
      for(let i=0;i<3;i++){
        b.face();
        b.markMotion('cast',.32,i);
        const [x,y]=bossReleaseWorld(b)??[e.cx,e.cy];
        const base=Math.atan2(a.p.cy-y,a.p.cx-x);
        a.cues.push('shoot');
        for(const k of [-1,0,1])b.shoot(base+k*.22,340,8,[255,120,200]);
        yield .5;
      }
      yield .3;
    },
    *dive(b){
      const {a,e}=b,top=b.floor-260;
      b.auto=false;
      // The tell runs concurrently with the tracking ascent.
      b.warn(b.pace ? 1.12 : .8);
      b.markMotion('rise',.82);
      for(let i=0;i<16;i++){
        e.vx=clamp((a.p.cx-e.cx)*4,-400,400);
        e.vy=clamp((top-e.cy)*4,-400,400);
        // boss_identity.readable also extends a tracking delay when it
        // exactly matches the remaining tell (e.g. the last step at 20 Hz).
        yield !b.pace&&Math.abs(b.tele-.05)<.001?b.warn(.05):.05;
      }
      e.vx=e.vy=0;
      // Campaign dive locks its direction at the end of the ascent, so
      // sidestepping after the tell actually leaves the attack's path.
      const aim=b.pace?[a.p.cx,a.p.cy]:null;
      b.markMotion('suspend',b.pace ? .32+b.pace.warning : .25);
      yield b.pace ? .32+b.pace.warning : .25;
      const dx=(aim?.[0]??a.p.cx)-e.cx,dy=(aim?.[1]??a.p.cy)-e.cy,n=Math.hypot(dx,dy)||1;
      b.markMotion('plunge',1.5);
      if(Math.abs(dx)>10)e.face=Math.sign(dx);
      e.vx=dx/n*650;
      e.vy=dy/n*650;
      if(b.pace){
        // If the player jumps over the line of sight, the slam still aims down.
        e.vy=Math.max(360,e.vy);
        e.vx=Math.sign(e.vx)*Math.sqrt(650**2-e.vy**2);
      }
      a.cues.push('dash');
      const start=b.time;
      yield ()=>{
        if(b.pace&&e.hitWall)e.vx=0; // slide along the wall into the floor, no midair shockwave
        return e.ground||(!b.pace&&(!!e.hitWall||e.hitCeiling))||b.time>start+1.5;
      };
      e.vx=e.vy=0;
      if(e.ground||!b.pace)land(b,30,360,1.8,[255,90,150]);
      yield b.pace ? .95 : .6;
    },
    *orbs(b){
      const {a,e}=b,phase=b.phase(),n=10+2*phase;
      b.auto=false;
      e.vx=e.vy=0;
      yield b.warn(.6);
      for(let wave=0;wave<(phase<3?2:3);wave++){
        a.cues.push('shoot');
        b.markMotion('cast',.34,wave);
        const offset=wave*Math.PI/n+b.range(0,.3);
        for(let i=0;i<n;i++)b.shoot(offset+i*2*Math.PI/n,230,9,[255,80,150]);
        yield .55;
      }
      yield .3;
    },
    *spikes(b){
      const {a,e}=b,phase=b.phase();
      e.vx=e.vy=0;
      yield b.warn(.5);
      for(let i=0;i<4+phase;i++){
        b.markMotion('cast',.30,i);
        const x=a.p.cx+(i?b.range(-40,40):0);
        b.hazard(()=>({x:x-22,y:b.floor-230,w:44,h:230}),.3,e.spec.dmg,.85-.1*phase,[255,90,140],'spear');
        a.cues.push('bomb');
        yield .45;
      }
      yield .9;
    },
    *crown(b){
      const {a,e}=b;
      e.vx=e.vy=0;
      yield b.warn(1);
      b.swing=.42;
      const [lo,hi]=b.arena,width=Math.max(1,hi-lo);
      const lanes=Array.from({length:7},(_,i)=>lo+width*(i+.5)/7);
      for(let wave=0;wave<2;wave++){
        b.markMotion('cast',.43,wave);
        // Preserve the first (left) lane on ties, just like Python's min.
        const distance=(x:number)=>Math.abs(x-a.p.cx);
        const safe=lanes.reduce((best,x,i)=>distance(x)<distance(lanes[best])?i:best,0);
        for(const [i,x] of lanes.entries()){
          if(Math.abs(i-safe)<=1)continue;
          b.hazard(()=>({x:x-23,y:b.floor-220,w:46,h:220}),.28,e.spec.dmg,.95,[130,213,255],'royal');
        }
        a.cues.push('trap_warning');
        yield 1.3;
      }
      yield 1;
    }
  }
};

export const finalBosses:Record<string,BossKit>={DragonBoss:dragon,KingBoss:king};
