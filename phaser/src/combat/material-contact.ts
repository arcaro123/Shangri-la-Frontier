import type {Weapon} from '../core/types';
import {weaponGesture} from './weapon-motion';

export type ImpactMaterial='iron'|'bone'|'flesh'|'slime'|'arcane';
export type ImpactGesture='cut'|'crush'|'pierce'|'pulse';
export type MaterialImpact={x:number;y:number;face:number;born:number;material:ImpactMaterial;gesture?:ImpactGesture;weight:number;seed:number};
export const IMPACT_LIFE=16,MAX_IMPACTS=12;
export function impactMaterial(sheet:string,armor:boolean,blocked=false):ImpactMaterial {
  if(blocked||armor||/knight|guardian|sentinel|armou?r/i.test(sheet))return 'iron';
  if(/esquelet|skeleton/i.test(sheet))return 'bone';
  if(/slime|gelatina/i.test(sheet))return 'slime';
  if(/mage|mag|fantasma|spect|ghost/i.test(sheet))return 'arcane';
  return 'flesh';
}
export function impactWeight(w:Weapon){const g=weaponGesture(w);return g==='crush'||g==='cleave'?1.26:g==='quick'||g==='throw'||g==='bow'?.78:1}
export function impactGesture(w:Weapon):ImpactGesture {
  const g=weaponGesture(w);
  if(g==='crush'||g==='guard')return 'crush';
  if(g==='cast')return 'pulse';
  if(g==='bow'||g==='bolt'||g==='thrust'||g==='throw')return 'pierce';
  return 'cut';
}
export function rememberImpact(queue:MaterialImpact[],event:MaterialImpact){
  // Contacts can be bursty (area attacks and chained bolts). Replace the oldest
  // rather than allocate a sprite per target or flash the entire viewport.
  if(queue.length>=MAX_IMPACTS)queue.shift();
  queue.push(event);
}
