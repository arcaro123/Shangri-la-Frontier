import type {Attack} from './attack';
import type {Shot} from './projectiles';
import type {Arena} from '../world/arena';
import type {Enemy} from '../enemies/enemy';
import type {Player} from '../player/player';
const jumpReady=new WeakMap<Player,number>(),healReady=new WeakMap<Player,number>();
function first(a:Attack){
 const used=a.used??=new Set<string>();
 if(used.has('guardian_perk'))return false;
 used.add('guardian_perk');return true;
}
export function prepareGuardianPerk(a:Attack,afterRoll:boolean){
 if(a.weapon.id==='dent_ogre')a.guardianReady=afterRoll;
 if(a.weapon.id==='tall_ombra'&&a.switched)a.weapon.dmg*=1.20;
}
export function guardianMeleeTarget(a:Arena,attack:Attack,e:Enemy){
 const p=a.p,w=attack.weapon;
 switch(w.id){
 case 'dent_ogre':if(attack.guardianReady&&p.rollCd>0&&first(attack)){p.rollCd=Math.max(0,p.rollCd-.25);a.label(p.cx,p.y-8,'Esquiva més ràpida','#b8ded4')}break;
 case 'fil_reina':if(!e.spec.boss&&!e.dead&&Math.abs(e.cx-p.cx)>w.reach[0]*.72)e.poison=Math.max(e.poison,3.8);break;
 case 'agulla_gebre':if(attack.air&&!p.ground&&p.airJump===0&&a.f.modifiers?.doubleJump!==false&&p.time>=(jumpReady.get(p)??0)&&first(attack)){p.airJump=1;jumpReady.set(p,p.time+5);a.label(p.cx,p.y-8,'Segon salt','#8be6ff')}break;
 case 'ressonador_quars':if(e.armor&&first(attack))p.guard(12);break;
 }
}
export function guardianMeleeGroup(a:Arena,attack:Attack,hits:number){
 const p=a.p;
 if(attack.weapon.id==='dall_campana'&&attack.last&&hits>=2&&p.hp<p.maxHp&&p.time>=(healReady.get(p)??0)&&first(attack)){
 const recovered=Math.min(6,p.maxHp-p.hp);
 p.hp+=recovered;healReady.set(p,p.time+8);a.label(p.cx,p.y-8,'+'+Math.ceil(recovered)+' PV','#76e3ca');
 }
}
export function guardianReflect(a:Arena,attack:Attack){
 if(attack.weapon.id==='corona_invertida'&&first(attack))a.skills.refund(1.25);
}
export function guardianProjectile(a:Arena,attack:Attack,s:Shot){
 if(attack.weapon.id==='ballesta_carmesina'&&s.hits.size===1&&first(attack)){
 const p=a.p,id=attack.weapon.id,max=p.ammoMax(id);
 p.ammo[id]=Math.min(max,(p.ammo[id]??max)+1);
 a.label(p.cx,p.y-8,'+1 tret','#ff99ac');
 }
}
