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
  orbs:'cast',crown:'cast',crystal_rain:'cast',breath:'cast',spikes:'cast',web:'web',summon:'call',blink:'phase',vanish:'phase'
};
export const guardIntent=(action:string|null|undefined)=>intents[action??''];
export const unit=(q:number)=>Math.max(0,Math.min(1,q));
export const smooth=(t:number)=>{const a=unit(t);return a*a*(3-2*a)};
export const windupProgress=(left:number,total:number)=>left>0?smooth(1-left/Math.max(left,total,.01)):0;
export const releaseProgress=(age:number,window:number)=>age>=0&&age<window?unit(age/window):undefined;
