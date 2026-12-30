import {Legacy} from '../narrative/history';
import type {Resources} from '../saves/migrate';
import type {Expedition} from '../world/expedition';
import {travelURL} from '../world/region';
import {Journey} from './journey';
import {common,copyGear} from '../weapons/gear';

export const freeClasses=['espadatxi','tanc','arquer'] as const;
export type FreeClass=typeof freeClasses[number];
export function freeClass(id:string|null):id is FreeClass {
  return freeClasses.some(value=>value===id);
}

export function startFree(c:Resources,role:FreeClass,seed:number){
  const j=new Journey(c.data);
  j.free=true;
  const h=j.home=new Legacy(c.book);
  h.intro=true;h.attempts=1;h.role=role;h.seed=seed;
  h.unlocked=Object.keys(c.f.weapons);
  return j;
}

/** Leaves the completed level without a hub, preserving gear and current HP.
 * The next player instance starts with the class's flask capacity. */
export function leaveFree(g:Expedition,id:number,current:string){
  const j=g.journey;
  if(!j?.free||!g.unlocked||!g.departure||!g.routes.includes(id)||j.completed.has(g.r.id))return;
  const p=g.arena.p;
  j.completed.add(g.r.id);
  j.cells=g.cells+j.take('delivery')+j.take('route');
  for(const key of ['traveler','missing'])j.cells+=j.take(key);
  j.fragments=g.features.fragments;
  j.maxHp=p.maxHp;
  j.freeArrivalHp=p.hp;
  j.ranks={...g.f.modifiers?.ranks};
  j.gear=p.kit.map((id,i)=>{
    const equipped=g.f.modifiers?.gear?.[i];
    return equipped?.id===id?copyGear(equipped):common(id);
  });
  const [kind,amount]=j.data.bonuses[id];
  if(kind==='health'){j.maxHp+=amount;j.freeArrivalHp+=amount}
  else j.cells+=amount;
  const url=new URL(travelURL(current,id,g.r.seed,[...j.completed])),q=url.searchParams;
  q.set('lliure','1');q.set('classe',j.home!.role);
  q.set('j',p.kit[0]);q.set('k',p.kit[1]);
  if(g.f.classInfo.skills){q.set('e',g.f.classInfo.skills[0]);q.set('r',g.f.classInfo.skills[1])}
  return url.href;
}
