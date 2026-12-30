import {clamp} from '../core/types';
import type {Tiles} from '../physics/tiles';
import type {Player} from '../player/player';
import type {Enemy} from './enemy';

/** The first biome and the practice fixtures keep their original behaviour.
 * These tactics only use information visible to ordinary field enemies. */
export function fieldAim(e:Enemy,p:Player,tiles:Tiles,stage:number,commit:number){
  if(e.aimLocked)return;
  if(stage===0||e.spec.boss){e.trackAim(p.cx,p.cy,commit);return}
  const dx=p.cx-e.cx,dy=p.cy-e.cy;
  if(p.hp<=0||e.blind>0||Math.abs(dx)>480||Math.abs(dy)>150||!tiles.clear(e.cx,e.cy,p.cx,p.cy)){
    if(e.timer<=commit)e.aimLocked=true;
    return;
  }
  // Lead only visible lateral travel, never a roll/jump predicted from input.
  // Stop tracking before release so the cue still gives the player time to react.
  const window=(.06+stage*.023)*clamp(Math.abs(dx)/180,.35,1);
  const x=p.cx+clamp(p.vx*window,-52,52);
  const target=(x-e.cx)*dx>0&&!tiles.solid(x,p.cy)&&tiles.clear(e.cx,e.cy,x,p.cy)?x:p.cx;
  e.trackAim(target,p.cy,commit);
}

type Footwork={next:number;until:number;dir:number};
const feet=new WeakMap<Enemy,Footwork>();

/** One short, non-invulnerable retreat against a visible heavy wind-up.
 * Keep attack priority and damage unchanged; finish with a punishable pause. */
export function defensiveStep(e:Enemy,p:Player,tiles:Tiles,stage:number,sees:boolean){
  if(stage<4||e.spec.boss||e.flying||e.spec.neutral||e.stun>0||!e.ground||
    e.state!=='idle'||!sees||e.pursuit.motion||!['skeleton','knight'].includes(e.spec.sheet))return false;
  let m=feet.get(e);
  const dx=p.cx-e.cx,dir=dx>=0?-1:1,dist=Math.abs(dx);
  if(!m||e.time>=m.until){
    const a=p.attack;
    if((m&&e.time<m.next)||!a||a.weapon.kind!=='melee'||a.weapon.startup<.22||
      a.t>=a.weapon.startup||a.face!==dir||dist<38||dist>Math.min(190,a.weapon.reach[0]+58)||
      Math.abs(p.y+p.h-e.y-e.h)>26||!tiles.safeStep(e,dir))return false;
    m={next:e.time+5.4-stage*.24,until:e.time+.24,dir};
    feet.set(e,m);e.cool=Math.max(e.cool,.44);
  }
  if(m.dir!==dir||!tiles.safeStep(e,m.dir)){m.until=e.time;return false}
  e.face=-m.dir;e.vx=m.dir*(102+stage*5);
  return true;
}
