import type {Enemy} from '../enemies/enemy';
import type {Arena} from '../world/arena';

export function modifiedDamage(a:Arena,e:Enemy,wid:string,amount:number){
  const mods=a.f.modifiers;
  if(!mods)return amount;
  if(a.f.weapons[wid]?.kind==='magic'&&mods.relics?.includes('heart')){
    amount*=mods.relics.includes('clock')?1.20:1.12;
  }
  if(mods.engravings?.[wid]?.includes('execute')&&e.hp<e.maxHp/3)amount*=1.3;
  return amount;
}

// Melee and piercing attacks share their once-only triggers across targets.
// An explosion or a lightning chain starts a fresh set for each target.
export function engravingContact(a:Arena,e:Enemy,wid:string,spent?:Set<string>){
  const arts=a.f.modifiers?.engravings?.[wid];
  if(!arts?.length)return;
  const p=a.p;
  if(arts.includes('ward')&&p.wardCd<=0){
    p.shield=Math.max(p.shield,12);
    p.shieldT=Math.max(p.shieldT,3);
    p.wardCd=5;
  }
  if(arts.includes('vault')&&!p.ground&&!spent?.has('vault')){
    p.vy=-460;p.airRoll=true;
    spent?.add('vault');
  }
  if(!e.dead&&!e.spec.boss){
    if(arts.includes('hook')){
      e.vx=p.cx>e.cx?240:-240;
      e.stun=Math.max(e.stun,.34);
    }
    if(arts.includes('bind')){
      e.vx=0;e.stun=Math.max(e.stun,.65);
    }
  }
  if(arts.includes('wave')&&!spent?.has('wave')){
    spent?.add('wave');
    for(const enemy of a.enemies){
      if(!enemy.dead&&!enemy.spec.boss&&Math.hypot(enemy.cx-e.cx,enemy.cy-e.cy)<=90){
        enemy.stun=Math.max(enemy.stun,.8);
      }
    }
  }
}

export function rewardKill(a:Arena,wid:string|null){
  if(!wid||!a.f.weapons[wid])return;
  const p=a.p,books=a.f.modifiers?.engravings;
  const arts=books?.[wid];
  if(arts?.includes('reap')&&p.hp>0)p.hp=Math.min(p.maxHp,p.hp+3);
  if(arts?.includes('refund')){
    const cap=p.ammoMax(wid);
    p.ammo[wid]=Math.min(cap,(p.ammo[wid]??cap)+1);
  }
  if(books?.paths?.includes('resolve'))a.skills.refund(1,true);
}
