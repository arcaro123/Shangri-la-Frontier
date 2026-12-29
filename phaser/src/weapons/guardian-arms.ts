import type {Fixture,Weapon} from '../core/types';
import {heldRelicArt,relicHUDArt} from './held-relic-art';
const defs=[
['CapitaBoss',0,0,'dent_ogre','Dent de l’Ogre','daga',9,'b8ded4','El primer encert després d’esquivar escurça en 0,25 s la recàrrega de l’esquiva.'],
['DragonBoss',1,0,'buf_fornal','Buf de la Fornal','bacul_foc',21,'ff9759','La brasa esclata contra un enemic o una paret i destrueix projectils hostils a prop.'],
['SpiderQueen',2,0,'fil_reina','Fil de la Reina','fuet',12,'bcea83','La punta enverina durant 3,8 s els enemics normals.'],
['GhostBoss',3,0,'agulla_gebre','Agulla del Gebre','estoc',13,'8be6ff','Si encertes en l’aire, recuperes el doble salt gastat. Té 5 s de recàrrega.'],
['GolemBoss',4,0,'ressonador_quars','Ressonador de Quars','maca',23,'d8a4ff','Colpejar un enemic amb armadura activa una barrera de 12 punts quan es pot.'],
['BlackKnight',5,0,'tall_ombra','Tall de l’Ombra','katana',15,'ce91e6','Quan alternes armes, el primer tall d’aquesta fa un 20 % més de dany.'],
['KingBoss',5,1,'corona_invertida','Corona Invertida','escut',11,'ffdd87','El primer projectil que pares a cada cop escurça 1,25 s la recàrrega de les habilitats.'],
['BlackKnight',6,0,'ballesta_carmesina','Ballesta Carmesina','ballesta',17,'ff99ac','Si un mateix projectil travessa dos enemics, recuperes un tret.'],
['CapitaBoss',7,0,'dall_campana','Dall de la Campana','guadanya',17,'76e3ca','Si el final del combo toca dos enemics, recuperes 6 PV. Té 8 s de recàrrega.']
] as const;
export const guardianArms=defs.map(([boss,biome,ordinal,id,name,family,dmg,color,perk])=>({boss,biome,ordinal,id,name,family,dmg,color,perk}));
export const guardianRelic=(id:string)=>guardianArms.find(v=>v.id===id);
export const guardianReward=(biome:number,ordinal:number,boss:string)=>guardianArms.find(v=>v.biome===biome&&v.ordinal===ordinal&&v.boss===boss);
const specs:Partial<Record<string,Partial<Weapon>>>={dent_ogre:{reach:[39,25],startup:.08,recovery:.14,combo:2},buf_fornal:{startup:.20,recovery:.48,proj:'guardian_ember',speed:550},fil_reina:{reach:[113,27],recovery:.27,kb:75},agulla_gebre:{reach:[78,25],recovery:.23},ressonador_quars:{reach:[63,36],startup:.23,recovery:.42},tall_ombra:{reach:[74,30],startup:.14,recovery:.29,combo:2},corona_invertida:{reach:[45,45],startup:.11,recovery:.26,tags:['parry']},ballesta_carmesina:{startup:.16,recovery:.34,ammo:[4,1.5],speed:740},dall_campana:{reach:[92,42],startup:.19,recovery:.35,combo:2}};
export function addGuardianArms(f:Fixture):Fixture{
 if(f.weapons.dent_ogre)return f;
 const weapons={...f.weapons},weaponArt={...f.weaponArt};
 const rules=f.rules&&{...f.rules,floors:{...f.rules.floors},engravings:{...f.rules.engravings}};
 for(const d of guardianArms){
  const base=weapons[d.family];if(!base)continue;
  const c=parseInt(d.color,16);
  weapons[d.id]={...base,...specs[d.id],id:d.id,name:d.name,desc:d.perk,dmg:d.dmg,guardianGift:true,color:[c>>>16,(c>>>8)&255,c&255]};
  weaponArt[d.id]={grip:d.family==='escut'?[32,32]:[14,32],fixed:d.family==='escut'};
  if(rules){rules.floors[d.id]=.76;rules.engravings[d.id]=[]}
 }
 return {...f,weapons,weaponArt,rules};
}
const images=new Map<string,string>();
export function guardianArt(key:string){
 const [,kind,id]=/^(hud-weapon_|weapon_)([a-z_]+)$/.exec(key)??[];
 const d=guardianRelic(id);if(!d)return;
 const ready=images.get(key);if(ready)return ready;
 const color='#'+d.color;
 const result=kind==='hud-weapon_'?relicHUDArt(id,color):heldRelicArt(id,color);
 if(result)images.set(key,result);
 return result;
}
