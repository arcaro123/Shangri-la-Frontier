import {guardianMeleeTarget,guardianMeleeGroup,guardianReflect,guardianProjectile} from './guardian-perks';
import type {Attack} from './attack';
import type {Shot} from './projectiles';
import type {Enemy} from '../enemies/enemy';
import type {Arena} from '../world/arena';

// Effects belong to the successful attack, including any primary shot that
// outlives it. Keep their keys separate from collision target IDs.
function once(attack:Attack,key:string){
  const used=attack.used??=new Set<string>();
  if(used.has(key))return false;
  used.add(key);
  return true;
}

function quicken(a:Arena,attack:Attack,factor:number){
  if(!once(attack,'recovery'))return;
  const w=attack.weapon;
  const floor=a.f.weapons[w.id].recovery*(a.f.rules?.floors[w.id]??0);
  attack.weapon={...w,recovery:Math.max(floor,w.recovery*factor)};
}

function roll(a:Arena,seconds:number){
  a.p.rollCd=Math.max(0,a.p.rollCd-seconds);
}

function ammo(a:Arena,id:string,amount:number){
  const p=a.p,max=p.ammoMax(id);
  p.ammo[id]=Math.min(max,(p.ammo[id]??max)+amount);
}

/** Per-target effects run on accepted hits, before the group of contacts closes. */
export function meleeTarget(a:Arena,attack:Attack,e:Enemy){
  const w=attack.weapon,dx=Math.abs(e.cx-a.p.cx);
  guardianMeleeTarget(a,attack,e);
  switch(w.legend){
    case 'llanca':
      if(dx>w.reach[0]*.78&&once(attack,'legend_tip'))a.skills.refund(.35);
      break;
    case 'maca':
      if(e.armor&&once(attack,'legend_armor'))a.skills.refund(.55);
      break;
    case 'fuet':
      if(!e.spec.boss&&!e.dead&&dx>w.reach[0]*.7)e.slow=Math.max(e.slow,1.3);
      break;
  }
  switch(w.signature){
    case 'gran':if(once(attack,'guard'))a.p.guard(8);break;
    case 'maca':if(e.armor)quicken(a,attack,.88);break;
    case 'fuet':if(dx>w.reach[0]*.7&&once(attack,'roll'))roll(a,.12);break;
    case 'estoc':if(once(attack,'roll'))roll(a,.10);break;
  }
}

function legendaryMelee(a:Arena,attack:Attack,hits:number){
  switch(attack.weapon.legend){
    case 'espasa':
      if(attack.last&&once(attack,'legend_combo'))a.skills.refund(.45);
      break;
    case 'daga':
      if(attack.legendReady&&once(attack,'legend_dodge'))roll(a,.22);
      break;
    case 'gran':
      if(once(attack,'legend_guard'))a.p.guard(11);
      break;
    case 'destral':
      if(hits>=2&&once(attack,'legend_double'))roll(a,.22);
      break;
    case 'estoc':
      if(attack.legendReady&&once(attack,'legend_low'))a.skills.refund(.35,true);
      break;
    case 'katana':
      if(attack.legendReady&&once(attack,'legend_switch'))roll(a,.18);
      break;
    case 'guadanya':
      if(hits>=3&&once(attack,'legend_triple'))a.skills.refund(.50,true);
      break;
  }
}

function mobility(a:Arena,attack:Attack,distance?:number){
  const mutations=a.f.modifiers?.mutations;
  if(mutations?.includes('wind')&&attack.air&&once(attack,'mut_wind'))roll(a,.10);
  if(mutations?.includes('balance')&&attack.switched&&once(attack,'mut_balance'))roll(a,.08);
  if(distance!==undefined&&distance>=180&&mutations?.includes('echo')&&once(attack,'mut_echo'))roll(a,.12);
}

function guildSwitch(a:Arena,attack:Attack){
  const guild=a.f.modifiers?.guild;
  if(guild?.effect==='switch'&&attack.switched&&once(attack,'guild_switch'))roll(a,.04*guild.rank);
}

/** A single active window can contain several substeps with distinct targets. */
export function afterMelee(a:Arena,attack:Attack,hits:number){
  if(!hits)return;
  const p=a.p,w=attack.weapon,mods=a.f.modifiers;
  const count=attack.hits=(attack.hits??0)+hits;
  guardianMeleeGroup(a,attack,count);
  // Native order matters because all guard effects share a single cooldown.
  if(w.signature==='espasa'&&attack.last)quicken(a,attack,.88);
  if(w.signature==='destral'&&count>=2)quicken(a,attack,.85);
  if(w.signature==='guadanya'&&count>=3&&once(attack,'guard'))p.guard(6);
  const ranks=mods?.ranks;
  if(attack.last&&ranks?.guarda&&once(attack,'vortex_guard')){
    p.guard(4*Math.min(3,ranks.guarda)+(ranks.flux?2:0));
  }
  legendaryMelee(a,attack,count);
  for(const key of attack.activeMods??[]){
    const affix=a.f.rules?.affixes[key];
    if(!affix)continue;
    const field=affix[3],value=affix[5];
    if(field==='guard'&&once(attack,'gear_guard'))p.guard(value);
    if(field==='roll'&&once(attack,'gear_roll'))roll(a,value);
  }
  mobility(a,attack);
  if(mods?.mutations?.includes('guard')&&attack.low&&once(attack,'mut_guard'))p.guard(5);
  if(mods?.mutations?.includes('anchor')&&attack.last&&p.ground&&once(attack,'mut_anchor'))p.guard(6);
  guildSwitch(a,attack);
  const guild=mods?.guild;
  if(guild?.effect==='guard'&&once(attack,'guild_guard'))p.guard(2*guild.rank);
  if(guild?.effect==='healer'&&attack.last&&p.hp<p.maxHp*.5&&p.time>=p.guildHealUntil&&once(attack,'guild_heal')){
    p.hp=Math.min(p.maxHp,p.hp+guild.rank);
    p.guildHealUntil=p.time+8;
  }
}

export function reflect(a:Arena,attack:Attack){
  guardianReflect(a,attack);
  if(attack.weapon.signature==='escut')a.p.guard(6);
  if(attack.weapon.legend==='escut'&&once(attack,'legend_reflect'))a.skills.refund(1);
}

/** The native projectile registers a target only after contact effects run. */
export function primaryContact(a:Arena,attack:Attack,s:Shot,e:Enemy){
  if(s.hostile)return;
  guardianProjectile(a,attack,s);
  const distance=Math.hypot(s.x-s.originX,s.y-s.originY);
  switch(attack.weapon.legend){
    case 'arc':
      if(distance>=180&&once(attack,'legend_return'))roll(a,.18);
      break;
    case 'ballesta':
      if(s.hits.size===1&&once(attack,'legend_return'))ammo(a,'ballesta',.25);
      break;
    case 'bacul_gel':
      if(!e.spec.boss&&!e.dead){
        if(e.slow>0&&once(attack,'legend_return'))a.skills.refund(.5);
        e.slow=Math.max(e.slow,3);
      }
      break;
    case 'daga_llancadissa':
      if(distance>=120&&once(attack,'legend_return'))ammo(a,'daga_llancadissa',.35);
      break;
    case 'arc_llarg':
      if(distance>=180&&once(attack,'legend_guard'))a.p.guard(5);
      break;
    case 'bacul_veri':
      if(!e.spec.boss&&!e.dead&&e.poison>0){
        e.poison=Math.max(e.poison,4.6);
        e.slow=Math.max(e.slow,.8);
      }
      break;
  }
  mobility(a,attack,distance);
  guildSwitch(a,attack);
}
