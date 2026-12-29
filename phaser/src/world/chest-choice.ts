import {chestWeapon} from '../progression/armory';
import type {Expedition} from './expedition';
import type {Landmark} from './region';

export type ChestChoice={index:number;skill:string;weapon?:string};
export type SkillSlot=0|1;

/** Promote one existing weapon chest on newer routes without adding object
 * indices or consuming RNG, so explored maps and old saves pin the same loot. */
export function pairChestRewards(objects:Landmark[],skills:string[],seed:number,biome:number){
  const pool=objects.filter(o=>o.kind==='chest'&&o.reward?.kind==='weapon'&&o.reward.vault_guard===undefined&&
    !o.reward.curse&&!o.reward.vortex_gallery&&!o.reward.vortex_annex);
  if(pool.length>1&&skills.length){
    const reward=pool[(seed+biome*19)%pool.length].reward!;
    reward.pairedSkill=skills[(seed+biome*7)%skills.length];
  }
}

export function equippedSkills(run:Expedition):[string,string]{
  const skills=run.f.classInfo.skills;
  return [skills?.[0]??'granada',skills?.[1]??'trampa'];
}

export function chestChoice(run:Expedition,index:number):ChestChoice|undefined {
  const o=run.r.objects[index],item=o?.reward;
  const wanted=item?.kind==='skill'?item.id:item?.pairedSkill;
  const pool=Object.keys(run.f.skills??{});
  if(!o||!item||!wanted||!pool.includes(wanted))return;
  const equipped=equippedSkills(run),start=pool.indexOf(wanted);
  const skill=pool.slice(start).concat(pool.slice(0,start)).find(id=>!equipped.includes(id))??wanted;
  const weapon=item.pairedSkill&&item.id?
    chestWeapon(run.f,run.journey?.home,item.id,run.r.seed,run.r.id,o.x,o.y):undefined;
  return {index,skill,weapon:weapon&&Object.hasOwn(run.f.weapons,weapon)?weapon:undefined};
}

export const curseDelay=.90,curseLife=.23;
export function curseChest(run:Expedition,o:Landmark){
  const {arena:a,r}=run,{x,y}=o;
  // Clip the marked burst at masonry. The footprint never hits through a wall
  // or extends down through the supporting floor onto a separate passage.
  const extent=(dir:number)=>{
    let n=12;
    for(;n<=90;n+=6){
      if(a.tiles.solid(x+dir*n,y-14)||!a.tiles.clear(x,y-14,x+dir*n,y-14))break;
    }
    return n-6;
  };
  const l=extent(-1),rgt=extent(1);
  a.hazards.push({
    box:()=>({x:x-l,y:y-58,w:l+rgt,h:58}),
    delay:curseDelay,maxDelay:curseDelay,life:curseLife,
    dmg:1.55+Math.max(0,r.id)*.15,color:[224,128,255],visual:'chest-curse'
  });
  a.cues.push('trap_warning');
}
