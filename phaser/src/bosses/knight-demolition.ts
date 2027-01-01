import {clamp,overlap,type Box} from '../core/types';
import type {Director} from './director';

const spent=new WeakSet<Director>();
const minimumWidth=248;
export const demolitionCharge=3.45;

export function demolitionReady(b:Director){
  const [left,right]=b.arena;
  return b.kind==='BlackKnight'&&b.distinct&&!!b.pace?.demolition&&
    b.e.hp>0&&b.e.hp<=b.e.maxHp/3&&right-left>=minimumWidth&&!spent.has(b);
}

/** Fixed in the direction of the blade when it is planted. The flank
 * behind the blade is always wide enough to stand in, even by a wall. */
export function demolitionLane([left,right]:[number,number],cx:number,floor:number,face:number):Box{
  const side=Math.max(68,Math.min(96,(right-left)*.13));
  const root=clamp(cx,left+side,right-side);
  const reach=408;
  const x=face>0?root:Math.max(left,root-reach),end=face>0?Math.min(right,root+reach):root;
  return {x,y:floor-98,w:end-x,h:98};
}

export function* knightDemolition(b:Director){
  if(!demolitionReady(b))return;
  const {a,e}=b,p=a.p;
  spent.add(b); // No repeat, including if the player defeats him during the charge.
  b.face();e.vx=0;
  const face=e.face,box=demolitionLane(b.arena,e.cx,b.floor,face);
  const duration=b.warn(demolitionCharge);
  // No HUD prompt, marker icon or warning sound. The planted pose and
  // dark cracks in the affected flooring are the only clues.
  b.hazard(()=>box,.37,0,duration,[229,116,76],'demolition',true);
  yield duration;

  b.swing=.33;
  b.markMotion('impact',.42);
  a.cues.push('heavy');
  const foot=box.y+box.h;
  for(const frac of [.08,.32,.56,.82])a.impact(box.x+box.w*frac,foot-8);
  if(p.hp>0&&overlap(box,p.hurtbox())){
    p.hp=0;p.attack=null;p.healT=p.lunge=p.roll=0;p.vx=p.vy=0;
  }
  e.enter('idle',0);
  // The blade stays stuck shortly after impact, leaving a chance to end the duel.
  if(p.hp>0){
    const normal=e.vulnerability;
    e.vulnerability=normal*1.5;
    b.recoverUntil=b.time+1.55;
    yield 1.55;
    e.vulnerability=normal;
  }else yield .4;
}
