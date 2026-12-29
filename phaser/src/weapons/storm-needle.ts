import type {Attack} from '../combat/attack';
import type {Fixture,Weapon} from '../core/types';
import {heldStormArt,stormPortraitArt} from './held-relic-art';

export const stormNeedleId='agulla_tempesta';
export const stormChargeTime=.9;
export const stormChargedDamage=68;
export const stormPierceLimit=3;
const tapDamage=16;
const weapon:Weapon={
  id:stormNeedleId,name:'Agulla de Tempesta',kind:'magic',style:'cast',proj:'storm_needle',
  desc:'Toc ràpid: 16 de dany base. Mantén 0,9 s i deixa anar: 68 de dany base i fins a tres enemics travessats.',
  dmg:tapDamage,reach:[0,0],startup:.055,active:.055,recovery:.165,
  kb:70,move:.80,combo:1,speed:760,color:[144,224,255],tags:['magic'],clip:'player_atac_magia'
};

/** Add the Phaser weapon without changing the historical fixture format. */
export function addStormNeedle(f:Fixture):Fixture{
  if(f.weapons[stormNeedleId])return f;
  const rules=f.rules;
  return {...f,weapons:{...f.weapons,[stormNeedleId]:weapon},weaponArt:{...f.weaponArt,[stormNeedleId]:{grip:[14,32],fixed:false}},
    rules:rules&&{...rules,floors:{...rules.floors,[stormNeedleId]:.80},engravings:{...rules.engravings,[stormNeedleId]:[]}}};
}

export function boostStormNeedle(a:Attack){
  // Use the rolled item’s damage as the starting point, preserving quality,
  // mastery and class multipliers. Keep the fixture’s base weapon immutable.
  a.weapon={...a.weapon,dmg:a.weapon.dmg*(stormChargedDamage/tapDamage),
    startup:a.weapon.startup+.075,recovery:a.weapon.recovery+.33,kb:190,
    speed:(a.weapon.speed??760)*(980/760),tags:[...a.weapon.tags,'pierce']};
  a.charged=true;
}

export function stormNeedleArt(name:string){
  return name==='weapon_'+stormNeedleId?heldStormArt:name==='hud-weapon_'+stormNeedleId?stormPortraitArt:undefined;
}
