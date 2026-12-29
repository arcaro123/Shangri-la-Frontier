import type {Fixture,Weapon} from '../core/types';

// Kept on the copy, not the weapon definition: two identical swords can have
// different damage and recovery. No field on earlier saves means stock stats.
export const finishes=[
  {name:'De sèrie',damage:1,recovery:1,color:0xe9e0ca,tint:0xffffff},
  {name:'Lleugera',damage:.80,recovery:.81,color:0x9debd9,tint:0xc9ffec},
  {name:'Àgil',damage:.92,recovery:.90,color:0xa2d5ff,tint:0xd9eaff},
  {name:'Reforçada',damage:1.10,recovery:1.09,color:0xffcf92,tint:0xffe6c6},
  {name:'Pesant',damage:1.19,recovery:1.17,color:0xe2b2ff,tint:0xefdbff},
  {name:'Temperada',damage:1.10,recovery:.96,color:0xffe6a1,tint:0xffefbf},
] as const;
export const GUARDIAN_UPGRADE_FINISH=5;
export type Gear={id:string;q:number;mods:string[];finish?:number};
export type GearSlot=0|1;
export const common=(id:string):Gear=>({id,q:0,mods:[]});
export const finishOf=(gear?:Gear)=>finishes[gear?.finish??0]??finishes[0];
export const copyGear=(gear:Gear):Gear=>({...gear,mods:gear.mods.slice()});
export function gearAt(f:Fixture,kit:readonly string[],slot:GearSlot):Gear{
  const gear=f.modifiers?.gear?.[slot];
  return gear?.id===kit[slot]?gear:common(kit[slot]);
}
export function fromChest(id:string,seed:number,biome:number,x:number,y:number):Gear{
  // Independent of combat RNG and of ambush clear order or object array order.
  let hash=0x811c9dc5;
  for(const char of `${seed}/${biome}/${x}/${y}/${id}`)hash=Math.imul(hash^char.charCodeAt(0),0x01000193);
  hash^=hash>>>16;
  hash=Math.imul(hash,0x85ebca6b);hash^=hash>>>13;
  return {...common(id),finish:(hash>>>0)%GUARDIAN_UPGRADE_FINISH};
}
export function finishedDamage(base:number,gear?:Gear){
  const multiplier=finishOf(gear).damage;
  return multiplier===1?base:Math.round(base*multiplier*10)/10;
}
export function finishedRecovery(base:number,gear?:Gear){return base*finishOf(gear).recovery}
export function applyFinish(w:Weapon,item:Gear|undefined){
  if(item?.id!==w.id||!item.finish)return;
  w.dmg=finishedDamage(w.dmg,item);
  w.recovery=finishedRecovery(w.recovery,item);
}
