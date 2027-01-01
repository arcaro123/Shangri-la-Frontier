import {snapshot,type Snapshot} from '../saves/snapshot';
import type {Expedition} from '../world/expedition';
import type {Point} from '../world/region';

export type AscentStage=0|1|2;
export const ascentArrival=[
  'El terra ha cedit · Remuntada I de III',
  'La fortalesa s’ensorra · Remuntada II de III',
  'La llum és a prop · Remuntada III de III'
] as const;

/** The echo belongs to the story campaign. Practice, free expedition,
 * old boss galleries and already completed endings do not replay it. */
export function nextAscent(run:Expedition):AscentStage|undefined{
  const {r,journey:j}=run;
  if(r.id!==5||!run.departure||!run.unlocked||!j?.home?.intro||j.free||j.completed.has(5))return;
  if(r.ascent!==undefined)return r.ascent===2?undefined:r.ascent===0?1:2;
  const king=r.objects.findIndex(o=>o.kind==='boss'&&o.id==='KingBoss');
  if(king>=0&&run.cleared.has(king))return 0;
}

/** Carry the current player, not the gear they entered the King's level
 * with. Map-indexed state must never leak across the collapse/stage swap. */
export function ascentCheckpoint(g:Expedition,stage:AscentStage,start:Point):Snapshot{
  const state=snapshot(g.journey!,g);
  const local=state.run!;
  Object.assign(local,{
    ascent:stage,bench:start,kingCorpse:undefined,kingWall:undefined,exitKey:undefined,portal:undefined,routeLayout:undefined,
    cleared:[],dead:[],used:[],found:[],steps:[],solved:false,
    secretReward:undefined,secretOffering:undefined,seal:false,protected:false,companion:false,
    events:undefined,exitDiscovered:undefined,guildHoist:undefined,
    fog:[],sites:[],drops:[],neutralRage:undefined,refuge:undefined,
    cacheBudget:undefined,skillsOnGround:undefined,weaponsOnGround:undefined
  });
  return state;
}
