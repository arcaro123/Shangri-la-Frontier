import type {Landmark,Spawn} from '../region';
import {Room,tile} from './room';
import {WorldRandom} from './random';

const grounding=new Set(['Lizard','Orc','Golem','Minotaur','Ogre','Skeleton','Knight']);

/** Re-use one existing field spawn; don't consume the room RNG, reorder spawn
 * indices, or replace a target that a boss, vault or side encounter requires. */
export function markTerritorial(r:Room,spawns:Spawn[],objects:Landmark[]){
  if(!r.flatArenas)return;
  const required=new Set(objects.flatMap(o=>o.reward?.vault_guard===undefined?[]:[o.reward.vault_guard]));
  const terrain=spawns.filter(s=>{
    if(!grounding.has(s.id)||s.elite||required.has(s.key??-1))return false;
    const dx=Math.abs(s.x-r.start[0]),dy=Math.abs(s.y-r.start[1]);
    return (dx>380||dy>120)&&r.flat(tile(s.x),tile(s.y+2),1)&&!r.nearShaft(s.x,s.y,130)
      &&!r.arenas.some(a=>s.x>(a.left??a.x0*32)-170&&s.x<(a.right??a.x1*32)+170&&Math.abs(s.y-a.y)<230)
      &&!r.secrets.some(({bounds:[l,t,w,h]})=>s.x>=l*32-64&&s.x<=(l+w)*32+64&&s.y>=t*32-64&&s.y<=(t+h)*32+48);
  });
  const neighbours=(s:Spawn)=>spawns.filter(other=>other!==s&&Math.abs(other.x-s.x)<=300&&Math.abs(other.y-s.y)<=100).length;
  // Prefer sites where the player can discover the witness reaction as well
  // as the direct-hit response, but never move an existing spawn to force it.
  const seeded=new WorldRandom(r.seed*1553+r.id*5237+413);
  const preferred=terrain.filter(s=>neighbours(s)>0);
  const candidates=preferred.length?preferred:terrain;
  if(candidates.length)seeded.choice(candidates).neutral=true;
}
