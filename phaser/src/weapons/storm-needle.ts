import type {Attack} from '../combat/attack';
import type {Fixture,Weapon} from '../core/types';
import {heldStormArt} from './held-relic-art';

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

const art='<path fill="#19203a" d="M4 23h3v-4h3v-4h3v-4h3V8h3V5h3V2h7v8h-2v3h-3v3h-4v3h-4v3h-4v4H9v4H3v-3H1v-3h3z"/><path fill="#72534c" d="M5 23h5v-4h3v-4h4v3h3v1h-4v3h-4v4H9v3H4v-3H2v-1h3z"/><path fill="#c68557" d="M6 23h3v-4h3v-3h4v2h-4v4h-3v4H6z"/><path fill="#655ad1" d="M13 16v-3h4V9h3V6h3V3h5v6h-2v3h-3v3h-4v3h-4v-2z"/><path fill="#51aaff" d="M15 14h3v-3h3V8h3V5h3v3h-2v4h-4v3h-3v2h-3z"/><path fill="#ccfaff" d="M18 13h3v-3h3V7h2v3h-3v3h-3v2h-2z"/><path fill="#9de9ff" d="M27 1h2v2h-2zm2 12h2v2h-2zM13 7h2v2h-2z"/><path fill="#b68af7" d="M10 10h1v2h-1zm17 8h2v1h-2z"/>';
const image=(hud:boolean)=>'data:image/svg+xml;charset=utf-8,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="'+(hud?64:32)+'" height="'+(hud?64:32)+'" viewBox="0 0 32 32" shape-rendering="crispEdges">'+(hud?'<path fill="#211e34" d="M4 14v-5l6-6h13l6 6v14l-6 6H10l-6-6z"/><path fill="#373052" d="M6 12v-2l5-5h11l5 5v12l-5 5H11l-5-5z"/><g transform="translate(2 2) scale(.87)">'+art+'</g>':art)+'</svg>');
const hud=image(true);
export function stormNeedleArt(name:string){
  return name==='weapon_'+stormNeedleId?heldStormArt:name==='hud-weapon_'+stormNeedleId?hud:undefined;
}
