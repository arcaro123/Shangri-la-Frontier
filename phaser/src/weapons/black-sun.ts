import type {Fixture,Weapon} from '../core/types';
import {relicPortrait,weaponSVG} from './held-relic-art';

export const blackSunId='reliquiari_sol_negre';
export const blackSunUses=2;
export const blackSunStartup=3.25;
export const blackSunDamage=380;

const relic:Weapon={
  id:blackSunId,name:'Reliquiari del Sol Negre',kind:'magic',style:'cast',proj:'black_sun',
  desc:'Canalitza 3,25 s i allibera una explosió devastadora. Només 2 trets per expedició, sense recàrrega. Si cancel·les abans de disparar, no gastes cap ús.',
  dmg:blackSunDamage,reach:[0,0],startup:blackSunStartup,active:.10,recovery:1.15,
  kb:320,move:.26,combo:1,speed:390,ammo:[blackSunUses,0],
  color:[206,107,244],tags:['magic'],clip:'player_atac_magia'
};
export function addBlackSun(f:Fixture):Fixture{
  if(f.weapons[blackSunId])return f;
  return {...f,weapons:{...f.weapons,[blackSunId]:relic},
    weaponArt:{...f.weaponArt,[blackSunId]:{grip:[14,32],fixed:false}},
    rules:f.rules&&{...f.rules,floors:{...f.rules.floors,[blackSunId]:.8},engravings:{...f.rules.engravings,[blackSunId]:[]}}};
}
const body='<path fill="#191423" d="M2 28h23l9-10h4l4-7h10l4 5h5v9h3v14h-3v9h-5l-4 5H42l-4-7h-5l-8-10H2z"/>'+
 '<path fill="#8f6770" d="M4 29h19v6H4zm16-5h5v4h5v8h-5v4h-5z"/>'+
 '<path fill="#8a6a67" d="M27 29l8-8h8l2-6h5l4 5h4v8h3v8h-3v8h-4l-4 5h-5l-2-6h-8l-8-8z"/>'+
 '<path fill="#d9a974" d="M30 31l6-8h7v3h-5l-5 5zm5 7h8v3h-7zm12-21h3v3h-3zm9 7h2v5h-2zm-9 20h3v3h-3z"/>'+
 '<path fill="#652e85" d="M45 22h7l5 4v12l-5 4h-7l-6-5V27z"/>'+
 '<path fill="#edb4ff" d="M45 25h7l3 3v8l-3 3h-7l-3-3v-8z"/>'+
 '<path fill="#29122f" d="M47 27h4l2 3v4l-2 3h-4l-3-3v-4z"/>';
const portrait=relicPortrait(body,'#dbadf7'),held=weaponSVG(body);
export function blackSunArt(key:string){
  return key==='weapon_'+blackSunId?held:key==='hud-weapon_'+blackSunId?portrait:undefined;
}
