import type {Fixture} from '../core/types';
import type {Legacy} from '../narrative/history';
import {initialWeapons} from '../narrative/history';
import {guardianRelic} from '../weapons/guardian-arms';
import {WorldRandom} from '../world/generation/random';

const prices:Record<string,number>={
  estoc:90,ballesta:110,destral:110,llanca:115,bacul_gel:120,
  arc_llarg:125,bacul_veri:125,katana:145,tom_llamps:145,agulla_tempesta:130,guadanya:160,gran:180
};

export function unlockPrice(id:string){return prices[id]??120}

export function blueprint(h:Legacy,f:Fixture,id:string,budget:number):{spent:number;error:string}{
  if(!Object.hasOwn(f.weapons,id))return {spent:0,error:'Arma desconeguda.'};
  if(h.unlocked.includes(id))return {spent:0,error:'Aquesta arma ja pot sortir als cofres.'};
  if(guardianRelic(id))return {spent:0,error:'Has de derrotar el guardià per desbloquejar aquesta arma.'};
  const spent=unlockPrice(id);
  if(budget<spent)return {spent:0,error:'No tens prou brases.'};
  h.unlocked.push(id);
  return {spent,error:''};
}

export function lootPool(f:Fixture,h?:Legacy){
  return (h?h.unlocked:Object.keys(f.weapons)).filter(id=>Object.hasOwn(f.weapons,id)&&(h||!guardianRelic(id)));
}

export function chestWeapon(f:Fixture,h:Legacy|undefined,wanted:string,seed:number,biome:number,x:number,y:number){
  if(!h)return wanted;
  const pool=lootPool(f,h);
  if(!pool.length)return undefined;
  const rng=new WorldRandom(seed*131071+(biome+1)*10181+Math.floor(x)*61+Math.floor(y));
  if(pool.includes(wanted)){
    const discoveries=pool.filter(id=>!initialWeapons.includes(id)&&id!==wanted);
    return discoveries.length&&rng.random()<.30?rng.choice(discoveries):wanted;
  }
  const family=pool.filter(id=>f.weapons[id].kind===f.weapons[wanted]?.kind);
  return rng.choice(family.length?family:pool);
}
