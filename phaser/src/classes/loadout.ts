import type {CombatModifiers,Fixture} from '../core/types';

type Kit = [string,string];
const has = (map:object,key:string)=>Object.prototype.hasOwnProperty.call(map,key);
export const modes={
  base:'Sense millores',mastery:'Mestratge',legend:'Llegendàries',engraved:'Gravats',paths:'Camins'
};
export type TrainingMode=keyof typeof modes;
export function trainingMode(query:URLSearchParams):TrainingMode{
  const mode=query.get('mode');
  return mode&&has(modes,mode)?mode as TrainingMode:'base';
}

/** Apply a native starting class to an independent training session. */
export function withClass(f:Fixture,id:string,kit?:Kit):Fixture{
  if(!f.classes||!has(f.classes,id))throw Error('Classe desconeguda');
  const c=f.classes[id];
  const selected=kit??c.weapons;
  if(!selected||!selected.every(w=>has(f.weapons,w))||!c.hp)throw Error('Equipament incomplet');
  const name=id==='espadatxi'?'Espadatxí':id==='assassi'?'Assassí':c.name??id;
  return {...f,classInfo:c,player:{...f.player,name,hp:c.hp,maxHp:c.hp},kit:[...selected]};
}

// Each preset enables just one family of bonuses for the current training run.
function preset(f:Fixture,mode:TrainingMode):CombatModifiers|undefined{
  const rules=f.rules;
  if(!rules)return;
  switch(mode){
    case 'mastery':return {mastery:Object.fromEntries(Object.keys(f.weapons).map(w=>[w,rules.masteryXp]))};
    case 'legend':return {gear:f.kit.map(id=>({id,q:4,mods:[]}))};
    case 'engraved':return {engravings:Object.fromEntries(Object.keys(f.weapons).map(w=>[w,rules.engravings[w]]))};
    case 'paths':return {engravings:{paths:rules.engravings.paths}};
  }
}

/** Only the interactive arena can override the fixed comparison setup. */
export function fromQuery(f:Fixture,query:URLSearchParams):Fixture{
  const id=query.get('classe');
  if(query.has('bench')||!id||!f.classes||!has(f.classes,id))return f;
  const left=query.get('j'),right=query.get('k');
  const session=withClass(f,id,left&&right&&left!==right&&has(f.weapons,left)&&has(f.weapons,right)
    ?[left,right]:undefined);
  const e=query.get('e'),r=query.get('r');
  if(e&&r&&e!==r&&f.skills&&has(f.skills,e)&&has(f.skills,r)){
    session.classInfo={...session.classInfo,skills:[e,r]};
  }
  session.modifiers=preset(session,trainingMode(query));
  return session;
}
