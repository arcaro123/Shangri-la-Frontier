import type {Enemy} from './enemy';
import type {Tiles} from '../physics/tiles';
import type {Player} from '../player/player';

// Native ascension.factors. Apply once to both HP fields, before the first
// variant tick. The player's incoming damage factor is applied separately.
const health=[1,1.05,1.09,1.14,1.18];
export function ascensionHealth(tier:number,returning:boolean){
  const level=Math.min(4,Math.max(0,Math.trunc(tier)));
  return health[level]*(returning?1.10+.035*level:1);
}

const wards=new WeakMap<Enemy,{elapsed:number;base:number}>();
const reserves=new WeakMap<Enemy,number>();
export function wardActive(e:Enemy){
  return e.ascension===2&&!e.dead&&(wards.get(e)?.elapsed??0)<1.6;
}

/** The Python wrapper advances these timers before applying any local slow. */
export function variantTick(e:Enemy,dt:number){
  if(e.ascension===undefined||e.dead||e.spec.boss)return;
  switch(e.ascension){
    case 0:
      if(e.stun>0)e.stun=Math.max(0,e.stun-dt*.3);
      break;
    case 1:
      e.cool=Math.max(0,e.cool-dt*.3);
      break;
    case 2:{
      let ward=wards.get(e);
      if(!ward){
        ward={elapsed:0,base:e.vulnerability};
        wards.set(e,ward);
      }
      ward.elapsed=(ward.elapsed+dt)%4;
      e.vulnerability=ward.base*(ward.elapsed<1.6?.58:1);
      break;
    }
    case 3:{
      if(e.flash>0||e.hp<=0||e.hp>=e.maxHp)break;
      const available=reserves.get(e)??e.maxHp*.24;
      const amount=Math.min(dt*e.maxHp*.015,available,e.maxHp-e.hp);
      e.hp+=amount;
      reserves.set(e,available-amount);
      break;
    }
  }
}

// A shot can trigger one retreat, even if terrain prevents it or the player
// leaves sight. Keep shotAt intact for the animation's release and facing.
const consumed=new WeakMap<Enemy,number>();
export function rareArcher(e:Enemy,p:Pick<Player,'cx'|'cy'>,tiles:Tiles,dt:number):boolean{
  if(e.variant!=='archer')return false;
  const dir=-e.face;
  if(e.state==='n3_reposition'){
    e.timer=Math.max(0,e.timer-dt);
    if(e.timer<=0||e.stun>0||e.blind>0||!e.ground||!tiles.safeStep(e,dir)){
      e.enter('idle',0);e.vx=0;
    }else e.vx=dir*95;
    return true;
  }
  if(e.state!=='idle'||!Number.isFinite(e.shotAt)||consumed.get(e)===e.shotAt)return false;
  if(e.time-e.shotAt<.42){e.vx=0;return true}
  consumed.set(e,e.shotAt);
  if(!e.ground||Math.abs(e.cx-p.cx)>=420||Math.abs(e.cy-p.cy)>=120||
     !tiles.clear(e.cx,e.cy,p.cx,p.cy)||!tiles.safeStep(e,dir))return false;
  e.enter('n3_reposition',.65);
  e.vx=dir*95;
  return true;
}
