import type {Fixture} from '../core/types';
import type {Legacy} from '../narrative/history';
import {initialWeapons} from '../narrative/history';
import {guardianRelic} from '../weapons/guardian-arms';
import {common,GUARDIAN_UPGRADE_FINISH} from '../weapons/gear';
import {WorldRandom} from '../world/generation/random';

const prices:Record<string,number>={
  estoc:155,ballesta:175,destral:175,llanca:180,bacul_gel:190,
  arc_llarg:200,bacul_veri:200,katana:235,tom_llamps:235,agulla_tempesta:210,guadanya:250,gran:275,reliquiari_sol_negre:440,
  dent_ogre:330,buf_fornal:375,fil_reina:375,agulla_gebre:420,ressonador_quars:475,
  tall_ombra:525,corona_invertida:650,ballesta_carmesina:525,dall_campana:575
};

export function unlockPrice(id:string){return prices[id]??195}

// The previous release unlocked a specific relic on every victory. Those
// weapons stay unlocked and count as a prior victory on older saves.
export function guardianVictories(h:Legacy,id:string){
  return h.guardianVictories[id]??Number(h.unlocked.includes(id));
}

export function guardianLoot(f:Fixture,h:Legacy|undefined,relic:string,seed:number){
  const first=!h||guardianVictories(h,relic)===0;
  if(h)h.guardianVictories[relic]=Math.min(1e9,guardianVictories(h,relic)+1);
  if(first)return {item:common(relic),first};
  const pool=[...new Set(lootPool(f,h))].sort();
  if(!pool.length)return {item:undefined,first};
  const rng=new WorldRandom((Math.imul(seed,65537)+Math.imul(h!.guardianVictories[relic],96419)
    +Math.imul((guardianRelic(relic)?.biome??0)+1,12919)+(guardianRelic(relic)?.ordinal??0))>>>0);
  return {item:{...common(rng.choice(pool)),finish:GUARDIAN_UPGRADE_FINISH},first};
}

export function blueprint(h:Legacy,f:Fixture,id:string,budget:number):{spent:number;error:string}{
  if(!Object.hasOwn(f.weapons,id))return {spent:0,error:'Arma desconeguda.'};
  if(h.unlocked.includes(id))return {spent:0,error:'Aquesta arma ja pot sortir als cofres.'};
  if(guardianRelic(id)&&!guardianVictories(h,id))return {spent:0,error:'Has de derrotar el guardià per desbloquejar aquesta arma.'};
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
