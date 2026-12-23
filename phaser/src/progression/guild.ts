import type {Journey} from '../campaign/journey';
import type {Fixture} from '../core/types';
import {WorldRandom} from '../world/generation/random';
export function restoreCost(j:Journey){
  return Math.max(1,2+2*j.home!.restoration-Number(j.trust.bram>=3));
}
export function build(j:Journey,id:string){
  const h=j.home!,project=h.book.projects[id];
  if(id==='hall'){
    const cost=restoreCost(j);
    if(j.fragments<cost||h.restoration>=3)return false;
    j.fragments-=cost;h.restoration++;return true;
  }
  if(!project||h.projects.includes(id)||j.fragments<2||!j.aid.has(project[1])||h.restoration<project[2])return false;
  h.projects.push(id);j.fragments-=2;return true;
}
export function reason(j:Journey,key:string,index:number){
  const h=j.home!,book=h.book.books[key],node=book?.[index],owned=h.engravings[key]??[];
  if(!node||key!=='paths'&&!h.unlocked.includes(key))return 'Arma bloquejada';
  if(owned.includes(node.effect))return 'Gravat';
  if(key!=='paths'&&(index===2||index===4)&&owned.includes(book[6-index].effect))return 'Una altra tècnica triada';
  if(node.parent>=0&&!owned.includes(book[node.parent].effect))return 'Cal '+book[node.parent].name;
  if((h.mastery[key]??0)<node.xp)return 'Calen '+node.xp+' XP';
  if(j.fragments<node.cost)return 'Falten fragments';
  return '';
}
export function learn(j:Journey,key:string,index:number){
  if(reason(j,key,index))return false;
  const h=j.home!,n=h.book.books[key][index];
  (h.engravings[key]??=[]).push(n.effect);j.fragments-=n.cost;return true;
}
export function applyLegacy(j:Journey,f:Fixture){
  const h=j.home!,effect=h.paths[h.role];
  for(const id of f.kit)if(!h.unlocked.includes(id))h.unlocked.push(id);
  if(!j.gear&&h.projects.includes('forge')){
    const id=f.kit[0],affixes=j.data.compatible[id]??[],rng=new WorldRandom(h.seed*65537+83);
    j.gear=[{id,q:1,mods:affixes.length?[rng.choice(affixes)]:[]},{id:f.kit[1],q:0,mods:[]}];
  }
  f.modifiers={...f.modifiers,gear:j.gear,mastery:h.mastery,engravings:h.engravings,branches:h.branches,
    brut:j.scrolls[0],tact:j.scrolls[1],dmgLvl:j.damage,
    extraFlasks:j.maxFlasks?j.maxFlasks-(f.classInfo.flasks??2):Number(h.projects.includes('garden')),guild:effect?{effect,rank:h.rank}:undefined};
}
