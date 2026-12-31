/** Motifs and timing below are cosmetic. Warnings use the controller's current
 * countdown; releases restart at the real action timestamp; nothing is predicted. */
export type GuardFamily='ogre'|'golem'|'spider'|'ghost'|'knight'|'mage'|'dragon'|'king';
const families:Record<string,GuardFamily>={
  CapitaBoss:'ogre',GolemBoss:'golem',SpiderQueen:'spider',GhostBoss:'ghost',
  BlackKnight:'knight',ArchMage:'mage',DragonBoss:'dragon',KingBoss:'king'
};
export const guardFamily=(id:string)=>families[id];
export type GuardIntent='heavy'|'rush'|'leap'|'cast'|'web'|'call'|'phase';
const intents:Record<string,GuardIntent>={
  slam:'heavy',punch:'heavy',swipe:'heavy',combo:'heavy',charge:'rush',bash:'rush',dash:'rush',
  leap:'leap',pounce:'leap',dive:'leap',throw:'cast',barrage:'cast',ring:'cast',aimed:'cast',
  orbs:'cast',crown:'cast',crystal_rain:'cast',breath:'cast',web:'web',summon:'call',blink:'phase',vanish:'phase'
};
export const guardIntent=(action:string|null|undefined)=>intents[action??''];
export const unit=(q:number)=>Math.max(0,Math.min(1,q));
export const smooth=(t:number)=>{const a=unit(t);return a*a*(3-2*a)};
export const windupProgress=(left:number,total:number)=>left>0?smooth(1-left/Math.max(left,total,.01)):0;
export const releaseProgress=(age:number,window:number)=>age>=0&&age<window?unit(age/window):undefined;

// Per-family recoil is selected, not randomized. Mirroring and ground-contact
// clamps stay at the existing compositor; these are restrained offsets in pixels.
const gait:Record<GuardFamily,readonly [number,number,number,number]>={
  ogre:[6,5,7,5],golem:[3.5,4,4,2.4],spider:[7,7,5,6],ghost:[3,4,3.8,9],
  knight:[7,9,10,9],mage:[4,8,2.7,5.5],dragon:[8,7,7,5],king:[6,6,6,5.5]
};
export function guardGesture(family:GuardFamily,action:string|null|undefined,face:number,tele:number,tell:number,age:number,air:boolean){
  const intent=guardIntent(action),dir=face<0?-1:1;
  let [coil,tilt,drive,snap]=gait[family];
  if(intent==='leap'){coil*=.72;tilt*=.68;drive*=.56;}
  if(intent==='rush'){coil*=1.08;drive*=1.16;}
  if(intent==='call'||intent==='cast'||intent==='web'){drive*=.52;snap*=-.72;}
  const q=windupProgress(tele,tell);
  if(tele>0)return {x:-dir*coil*q,y:air?-q*2.7:0,angle:-dir*tilt*q};
  const t=releaseProgress(age,intent==='rush'?.43:.52);
  if(t===undefined||!intent)return {x:0,y:0,angle:0};
  const push=smooth(t/.17)*(1-smooth((t-.18)/.56));
  const settle=Math.sin(Math.PI*unit((t-.55)/.45))*.22;
  return {x:dir*drive*(push-settle),y:air?-Math.max(0,push)*1.5:0,angle:dir*snap*(push-settle)};
}
