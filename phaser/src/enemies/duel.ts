import type {ActorSpec,EnemySize,Fixture} from '../core/types';
import {challenge} from '../bosses/challenge';
import {ascensionHealth} from './variants';

function place(spec:ActorSpec,x:number):ActorSpec{
  return {...spec,x:x-spec.w/2,home:[x,spec.y+spec.h/2]};
}

/** Build an independent training encounter. Never change the comparison room. */
export function encounter(f:Fixture,query:URLSearchParams):Fixture{
  if(query.has('bench'))return f;
  const guard=query.get('guardia');
  if(guard)return challenge(f,guard,Number(query.get('fase')),query.get('pols')==='1');
  const id=query.get('duel'),r=f.roster;
  if(!id||!r||!Object.hasOwn(r,id))return f;
  const requested=query.get('mida');
  const size:EnemySize=requested==='gran'||requested==='petit'?requested:'mitja';
  const ask=query.get('aspecte')??'';
  const species=r[id].sizes[size].sheet;
  const rare=ask==='rare'&&(species==='archer'||species==='knight'||species==='mage');
  const ascending=/^[0-3]$/.test(ask)&&!r[id].sizes[size].flying;
  const appearance=rare||ascending?ask:'';
  const elite=query.get('elit')==='1'&&!appearance;
  const selected={...(elite?r[id].elites:r[id].sizes)[size]};
  let modifiers=f.modifiers;
  if(rare){
    selected.variant=species;
    selected.name=f.variants?.rare[species]??selected.name;
  }else if(ascending){
    const tier=Number(ask);
    selected.ascension=tier;
    selected.name=f.variants?.ascension[tier]??selected.name;
    modifiers={...modifiers,ascension:{tier,returning:true,gifts:[]}};
  }
  const actors=[selected];
  const pair=query.get('parella')==='1';
  if(pair){
    const support=id==='Skeleton'?r.Archer:r.Skeleton;
    actors.push(place(support.sizes.mitja,332));
  }
  const art=Object.fromEntries(Object.entries(f.art).filter(([key])=>key.startsWith('player_')));
  for(const actor of actors){
    if(modifiers?.ascension){
      const {tier,returning}=modifiers.ascension;
      actor.maxHp*=ascensionHealth(tier,returning);actor.hp=actor.maxHp;
    }
    const prefix=actor.variant?'rare_':actor.ascension!==undefined?actor.ascension+'_':'';
    for(const [role,count] of Object.entries(f.clips[actor.sheet])){
      const stem=actor.sheet+'_'+role;
      // Children of an ascended slime are ordinary slimes.
      const base=f.art[stem]?stem:'motion/'+stem;
      if(!prefix||actor.sheet==='slime')art[base]=count;
      if(prefix)art['motion/'+prefix+stem]=count;
    }
  }
  return {...f,art,actors,modifiers,duel:{id,size,appearance,elite,pair}};
}
