import type {CombatModifiers,Weapon} from '../core/types';
import type {Player} from '../player/player';
import {createAttack,type Attack} from './attack';
import {prepareGuardianPerk} from './guardian-perks';
import {applyFinish} from '../weapons/gear';

function prepareWeapon(w:Weapon,m:CombatModifiers){
  const branches=m.branches?.[w.id]??[];
  if(branches.length){
    const rank=Math.min(3,branches.length);
    const power=branches.filter(b=>b==='power').length;
    const tempo=branches.filter(b=>b==='tempo').length;
    w.dmg*=1+.12*rank;
    w.recovery*=1-.06*rank;
    w.dmg*=1+.08*power;
    w.recovery*=1-.08*tempo;
    w.color=power>tempo?[255,155,75]:tempo>power?[85,225,255]:[205,145,255];
  }

  const arts=[...(m.engravings?.[w.id]??w.arts??[])];
  w.arts=arts;
  if(arts.includes('temper'))w.dmg*=1.06;
  if(arts.includes('tempo'))w.recovery*=.82;
  if(m.engravings?.paths?.includes('poise')&&w.kind==='melee')w.recovery*=.88;
  if(arts.includes('guard'))w.tags.push('parry');
  if(arts.includes('venom'))w.tags.push('poison');
  if(arts.includes('weight')){w.kb*=1.4;w.active*=1.12}
  if(arts.includes('lunge'))w.lunge=340;
  if(arts.includes('reach'))w.reach=[w.reach[0]*1.22,w.reach[1]*1.12];
  if(arts.includes('speed')&&w.speed!==undefined)w.speed*=1.25;
  if(arts.includes('chain')&&w.chain!==undefined)w.chain+=2;
  if(arts.includes('range'))w.range=380;
}

function balance(w:Weapon,startupFloor:number,recoveryFloor:number){
  w.startup=Math.max(startupFloor,w.startup);
  w.recovery=Math.max(recoveryFloor,w.recovery);
  if(w.id==='escut')w.lunge=Math.min(70,w.lunge??70);
  else if(['gran','maca','destral','guadanya'].includes(w.id))w.lunge=Math.min(110,w.lunge??90);
  else if(w.id==='fuet')w.lunge=Math.min(85,w.lunge??65);
  else if(w.id==='daga')w.lunge=Math.min(200,w.lunge??170);
}

function active(condition:string,p:Player,a:Attack,afterRoll:boolean){
  switch(condition){
    case 'always':return true;
    case 'low':return p.hp<p.maxHp*.4;
    case 'full':return p.hp>p.maxHp*.9;
    case 'air':return !p.ground;
    case 'ground':return p.ground;
    case 'last':return a.last;
    case 'first':return a.combo===0;
    case 'after_roll':return afterRoll;
    default:return false;
  }
}

function legendary(p:Player,a:Attack,afterRoll:boolean){
  const w=a.weapon;
  w.legend=w.id;
  switch(w.id){
    case 'daga':a.legendReady=afterRoll;break;
    case 'gran':w.startup*=1.12;break;
    case 'bacul_foc':w.dmg*=.88;break;
    case 'tom_llamps':w.chain=Math.min(6,(w.chain??3)+2);w.dmg*=.90;break;
    case 'estoc':a.legendReady=p.hp<p.maxHp*.4;break;
    case 'katana':
      a.legendReady=a.switched;
      if(a.legendReady)w.startup*=.88;
      break;
  }
}

/** Snapshot a successful attack. Modifier order follows Player.start_attack. */
export function prepareAttack(p:Player,base:Weapon,combo:number,slot:number,previousSlot:number|null):Attack{
  const {modifiers,rules,weapons}=p.fixture;
  if(!modifiers&&!base.guardianGift)return createAttack(base.signature?{...base}:base,combo,p.face);

  const m=modifiers??{};
  const w:Weapon={...base,tags:[...base.tags]};
  const startupFloor=base.startup*.72;
  const recoveryFloor=base.recovery*(rules?.floors[w.id]??0);
  applyFinish(w,m.gear?.[slot]);
  prepareWeapon(w,m);
  balance(w,startupFloor,recoveryFloor);
  const a=createAttack(w,combo,p.face);
  const melee=w.kind==='melee',afterRoll=p.rollCd>0&&p.roll<=0;
  a.switched=previousSlot!==null&&previousSlot!==slot;
  a.air=!p.ground;
  a.low=p.hp<p.maxHp*.5;

  if((m.mastery?.[w.id]??0)>=(rules?.masteryXp??24)){
    w.signature=w.id;
    if(w.id==='daga'&&afterRoll)w.startup=Math.max(startupFloor,w.startup*.85);
    if(w.id==='katana'&&combo===1)w.startup=Math.max(startupFloor,w.startup*.88);
    if(w.id==='tom_llamps')w.chain=Math.min(6,(w.chain??3)+1);
  }

  const valor=Math.min(3,m.ranks?.valor??0),arcana=Math.min(3,m.ranks?.arcana??0);
  const ritme=Math.min(3,m.ranks?.ritme??0);
  const mixed=valor>0&&arcana>0&&
    (weapons[p.kit[0]].kind==='melee')!==(weapons[p.kit[1]].kind==='melee');
  let bonus=1+.06*(melee?valor:arcana);
  if(valor&&ritme&&melee&&a.last)bonus+=.05;
  if(mixed)bonus+=.03;
  w.dmg*=bonus;
  const reduction=.04*ritme+(ritme&&arcana&&!melee ? .04 : 0);
  if(reduction)w.recovery=Math.min(w.recovery,Math.max(recoveryFloor,w.recovery*(1-reduction)));

  // The slot has already been validated against item quality and affix groups.
  const item=m.gear?.[slot];
  if(item?.id===w.id){
    const applied:string[]=[];
    for(const key of item.mods){
      const affix=rules?.affixes[key];
      if(!affix)continue;
      const [,,,field,,value,condition]=affix;
      if(!active(condition,p,a,afterRoll))continue;
      applied.push(key);
      switch(field){
        case 'dmg':case 'recovery':case 'startup':case 'kb':w[field]*=value;break;
        case 'speed':case 'range':if(w[field]!==undefined)w[field]*=value;break;
        case 'chain':w.chain=Math.min(6,(w.chain??3)+value);break;
        case 'reach':w.reach=[w.reach[0]*value,w.reach[1]*value];break;
        // Guard and roll affixes take effect on contact.
      }
    }
    if(item.q===4)legendary(p,a,afterRoll);
    if(applied.length||item.q===4){
      a.activeMods=applied;
      balance(w,startupFloor,recoveryFloor);
    }
  }

  const mutations=m.mutations??[];
  if(mutations.includes('duel')&&a.last&&melee)w.dmg*=1.08;
  if(mutations.includes('focus')&&!melee&&p.hp>p.maxHp*.8)w.dmg*=1.07;
  if(mutations.includes('concord')&&mixed)w.dmg*=1.04;

  if(m.guild){
    const {effect,rank}=m.guild;
    if((effect==='combo'&&melee&&a.last)||(effect==='heavy'&&melee&&p.hp<p.maxHp*.6)||
       (effect==='magic'&&w.kind==='magic')||(effect==='ranged'&&w.kind==='ranged')||
       (effect==='air'&&w.kind==='ranged'&&!p.ground))w.dmg*=1+.03*rank;
    if(effect==='dodge'&&afterRoll)w.startup=Math.max(startupFloor,w.startup*(1-.03*rank));
  }
  if(a.last&&w.arts?.includes('finisher')){
    w.tags.push('guard_break');
    w.dmg*=1.35;
  }
  prepareGuardianPerk(a,afterRoll);
  return a;
}
