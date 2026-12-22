import type {ActorSpec,Fixture} from '../core/types';
import {ascensionHealth} from './variants';

/** Snapshot the combat settings for a practice fight. The original room and
 * the benchmark never use the training query. Expedition unlocks belong to
 * the campaign and are deliberately independent of the practice selector. */
export function difficulty(f:Fixture,q:URLSearchParams,variantTier?:number):Fixture{
  const rules=f.difficultyRules;
  if(!rules)return f;
  function index(key:string,values:unknown[]){
    const raw=q.get(key);
    return raw!==null&&/^\d+$/.test(raw)&&Number(raw)<values.length?Number(raw):null;
  }
  const level=index('bioma',rules.tiers);
  const fracture=index('fractura',rules.fractureNames)??0;
  const trial=fracture?0:index('prova',rules.trialNames)??0;
  const returning=q.get('retorn')==='1'||variantTier!==undefined;
  const tier=level===null?variantTier??0:rules.tiers[level];
  const modifiers={...f.modifiers,ascension:{tier,returning,gifts:f.modifiers?.ascension?.gifts??[]}};
  return {...f,practice:{level,trial,fracture,returning},modifiers,fracture};
}

/** All input templates are unscaled. Newly summoned enemies and slime
 * children go through the same path as the initial group, exactly once. */
export function combatProfile(f:Fixture,base:ActorSpec,spawnLevel?:number):ActorSpec{
  const settings=f.practice,rules=f.difficultyRules,act=f.modifiers?.ascension;
  if(!settings||!rules||!act)return {...base};
  const level=spawnLevel??settings.level??0;
  const major=base.sheet==='dragon'||base.sheet==='king';
  // levels.place_enemies uses the level index, while the maze supplies its
  // tier to minibosses. The two final guardians have no constructor level.
  const hpFactor=base.boss?(major?1:1+.3*rules.tiers[level]):1+.35*level;
  const dmgFactor=base.boss?1:1+.12*level;
  const maxHp=base.maxHp*hpFactor*ascensionHealth(act.tier,act.returning)*rules.trialHealth[settings.trial];
  return {...base,hp:maxHp,maxHp,dmg:base.dmg*dmgFactor,
    contact:base.contact===undefined?undefined:base.contact*dmgFactor};
}
