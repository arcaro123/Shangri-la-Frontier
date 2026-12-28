import type {Fixture,Weapon} from '../core/types';
import {heldRelicArt} from './held-relic-art';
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
const shapes=[
'M4 20h6v-4h3v-4h4V8h4V4h7v7h-3v5h-5v4h-5v5h-4v4H5v-6H2v-3z',
'M4 27h3v-4h4v-4h4v-4h4v-4h-2V6h3V2h7v4h3v7h-3v4h-5v4h-4v4h-4v4h-4v2H4z',
'M3 25h5v-6h5v-4h5v-3h4V8h4V4h-4V1h7v4h2v7h-4v5h-5v4h-6v4h-4v4H3z',
'M3 25h5v-5h5v-4h3v-4h3V8h4V4h4V1h4v5h-3v4h-4v4h-4v5h-5v4h3v4h-5v-3h-3v5H3z',
'M3 25h6v-4h4v-4h3v-4h-4V6h4V3h5V1h6v4h4v8h-4v4h-5v3h-5v4h-4v4H9v3H3z',
'M3 25h5v-5h-3v-4h5v4h4v-4h3v-5h3V6h4V2h6v7h-4v4h-4v5h-4v4h4v5h-5v-3h-4v4h-4v3H3z',
'M5 7h3V3h5v3h6V2h5v5h5v13h-3v5h-4v4h-5v3h-4v-4H8v-4H4v-5H2V7z',
'M2 25h5v-4h5v-4H7v-4H3V7h5v4h5v4h4v-4h4V6h-4V2h6v4h4v8h-3v5h-5v4h-5v4h-5v4H2z',
'M3 27h4v-4h4v-4h5v-5h5v-4h4V6h-8v4h-5v4H7V7h4V3h7V1h8v3h5v10h-4v6h-6v4h-5v4h-6v4H3z'];
const images=new Map<string,string>();
export function guardianArt(key:string){
 const [,kind,id]=/^(hud-weapon_|weapon_)([a-z_]+)$/.exec(key)??[];
 const d=guardianRelic(id);if(!d)return;
 const ready=images.get(key);if(ready)return ready;
 const hud=kind==='hud-weapon_';
 if(!hud){const result=heldRelicArt(id,'#'+d.color);if(result){images.set(key,result);return result}}
 const plate=hud?'<path fill="#334157" d="M7 2h18l5 5v18l-5 5H7l-5-5V7z"/><g transform="translate(4 4) scale(.75)">':'';
 const result='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 32 32" shape-rendering="crispEdges">${plate}<path d="${shapes[guardianArms.indexOf(d)]}" fill="#${d.color}" stroke="#1b1729" stroke-width="2" paint-order="stroke"/><path d="M8 24h4v-4h4v-4h4v-4h4V8h3v4h-3v4h-4v4h-4v4h-4v3H8z" fill="#f3f5e1" opacity=".8"/>${hud?'</g>':''}</svg>`);
 images.set(key,result);return result;
}
