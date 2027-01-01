import {ascentArrival} from '../campaign/final-ascent';
import {z} from 'zod';
import {Journey,type Campaign} from '../campaign/journey';
import {Legacy,type Book} from '../narrative/history';
import type {Fixture} from '../core/types';
import type {Expedition} from '../world/expedition';
import type {Region} from '../world/region';
import type {Chart} from '../ui/chart';
import {Refuge} from '../campaign/refuge';
import {blackSunId} from '../weapons/black-sun';
import {guardianRelic} from '../weapons/guardian-arms';
import {finishes} from '../weapons/gear';
import {freeClass} from '../campaign/free';
import {rememberGuildHoist} from '../narrative/iora-gallery';

const num=z.number().finite().min(0).max(1e9),count=num.int(),level=count.max(7);
const id=z.string().regex(/^[A-Za-z0-9_:.-]{1,96}$/).refine(k=>!Object.hasOwn(Object.prototype,k));
const ids=z.array(id).max(10000),levels=z.array(level).max(8);
const dict=<T extends z.ZodTypeAny>(type:T)=>z.record(id,type);
const gear=z.object({id,q:count.max(4),mods:ids.max(4),finish:count.max(finishes.length-1).optional()});
const history=z.object({
  intro:z.boolean(),restoration:count.max(3),seed:z.number().int().min(0).max(4294967295),role:id,
  trial:count.max(2),fracture:count.max(5),unlockedFracture:count.max(5),
  wins:count,attempts:count,kills:count,defeats:count,found:levels,trials:levels,fractureAwards:levels,
  shards:ids,claims:ids,projects:ids,endings:ids,unlocked:ids,guardianVictories:dict(count).optional(),emberReserve:count.optional(),
  mastery:dict(count.max(36)),engravings:dict(ids),branches:dict(z.array(z.enum(['power','tempo'])).max(3)),
  paths:dict(id),decisions:dict(count.max(1)),changed:dict(count),stories:dict(count.max(4)),
  spoken:ids,heard:ids,gifts:ids,defeated:dict(count),social:dict(count).optional()
});
const point=z.tuple([num,num]);
const checkpoint=z.object({
  kingCorpse:point.optional(),
  kingWall:count.max(3).optional(),
  ascent:z.union([z.literal(0),z.literal(1),z.literal(2)]).optional(),
  exitKey:z.literal(true).optional(),portal:z.boolean().optional(),routeLayout:z.enum(['woven','branched','lateral','graded','compact','compact-alt','compact-flat','compact-flat-alt','compact-flat-biome','compact-flat-biome-alt']).optional(),level,kit:z.tuple([id,id]),skills:z.tuple([id,id]),bench:point,
  hp:num.positive(),flasks:count.max(100),maxFlasks:count.max(100),slot:count.max(1),
  ammo:dict(num),cooldowns:point,cleared:z.array(count),dead:z.array(z.string().regex(/^[A-Za-z0-9_:.-]{1,96}(?:\/[LR]){0,2}$/)).max(10000),used:ids,found:z.array(count),
  steps:z.array(count).max(20),solved:z.boolean(),secretReward:z.literal(true).optional(),secretOffering:z.literal(true).optional(),seal:z.boolean(),protected:z.boolean(),companion:z.boolean(),
  events:z.array(z.object({kind:id,x:num,y:num,prop:id})).max(32).optional(),
  exitDiscovered:z.literal(true).optional(),
  guildHoist:z.object({open:z.boolean(),seen:count.max(3)}).optional(),
  fog:z.array(z.string().regex(/^[a-f0-9]+$/i).max(2048)).max(2048),
  sites:z.array(count),drops:z.array(z.object({x:num,y:num,value:count})).max(2000),
  neutralRage:dict(num).optional(),
  refuge:z.object({destination:level,reward:count,offers:z.array(z.object({item:gear,price:count,sold:z.boolean()})).max(3),
    left:z.array(gear).max(6),serial:count.max(6),renewed:z.boolean(),confirmed:z.boolean()}).optional(),
  cacheBudget:z.literal(true).optional(),
  skillsOnGround:z.array(z.object({index:count,skill:id,x:num,y:num})).max(512).optional(),
  weaponsOnGround:z.array(z.object({x:num,y:num,gear})).max(512).optional()
});
const schema=z.object({
  format:z.literal('vortex.phaser'),version:z.literal(1),home:history,run:checkpoint.optional(),free:z.literal(true).optional(),
  cells:count,fragments:count,maxHp:num,ranks:dict(count.max(3)),altars:levels,restored:ids,
  records:levels,guardians:levels,memorials:levels,deliveries:ids,aid:ids,discoveries:ids,owned:ids,
  equipped:ids.max(2),trust:dict(z.number().int().min(-10).max(10)),benefits:dict(num),
  choices:z.array(z.object({kind:id,biome:level,choice:count.max(1)})).max(100),
  completed:levels,recent:ids,special:ids,quiet:count.max(2),spring:z.boolean(),mutations:ids.max(3),
  gear:z.array(gear).length(2).optional(),blackSunAmmo:count.max(2).optional(),scrolls:z.tuple([count,count,count]),damage:count
});
export type Snapshot=z.infer<typeof schema>;
export type Checkpoint=z.infer<typeof checkpoint>;
export interface Catalog{f:Fixture;book:Book;data:Campaign}
export function readJSON(raw:string){
  if(raw.length>2_000_000)throw Error('Fitxer massa gran');
  return JSON.parse(raw,(key,value)=>{
    if(key==='__proto__'||key==='constructor'||key==='prototype')throw Error('Camp no admès');
    return value;
  });
}
export function check(value:unknown,{f,book,data}:Catalog){
  const s=schema.parse(value),h=s.home,r=s.run;
  const require=(ok:unknown)=>{if(!ok)throw Error('Dades de campanya incompatibles')};
  require(Object.hasOwn(book.paths,h.role));
  require(h.endings.every(k=>Object.hasOwn(book.endings,k)));
  require(h.unlocked.every(w=>Object.hasOwn(f.weapons,w))&&h.unlocked.length>0);
  require(!h.guardianVictories||Object.keys(h.guardianVictories).every(id=>guardianRelic(id)&&Object.hasOwn(f.weapons,id)));
  require(s.mutations.every(k=>Object.hasOwn(data.mutations,k)));
  require(s.equipped.every(k=>s.owned.includes(k))&&s.owned.every(k=>data.relics.some(([id])=>k===id)));
  require(Object.entries(h.paths).every(([k,v])=>book.paths[k]?.some(([,effect])=>effect===v)));
  require(Object.keys(h.decisions).every(k=>Object.hasOwn(book.decisions,k)));
  require(Object.entries(h.engravings).every(([key,v])=>v.every(n=>book.books[key]?.some(x=>x.effect===n))));
  require(!h.fracture||!h.trial);
  if(s.free)require(freeClass(h.role)&&!r?.refuge&&!h.fracture&&!h.trial&&!!r);
  if(r){
    require(!(r.kingCorpse||r.kingWall)||r.level===5&&r.ascent===undefined&&!s.free);
    require(r.ascent===undefined||!s.free&&r.level===5&&!r.refuge&&!r.exitKey&&!r.portal);
    require(r.kit.every(w=>Object.hasOwn(f.weapons,w))&&r.kit[0]!==r.kit[1]);
    require(r.skills.every(k=>Object.hasOwn(f.skills!,k))&&r.skills[0]!==r.skills[1]);
    require(s.maxHp>0&&r.hp<=s.maxHp&&r.flasks<=r.maxFlasks&&!s.completed.includes(r.level));
    require(!r.events||r.events.every(e=>Object.hasOwn(data.scenes,e.kind)));
    const validGear=(item:z.infer<typeof gear>)=>Object.hasOwn(f.weapons,item.id)&&item.mods.every(k=>data.compatible[item.id]?.includes(k));
    require(!s.gear||s.gear.every((item,i)=>item.id===r.kit[i]&&validGear(item)));
    require(!r.refuge||((r.level!==0||r.exitKey)&&r.refuge.destination!==r.level&&s.gear&&r.refuge.offers.every(o=>validGear(o.item))&&r.refuge.left.every(validGear)));
    require(!r.skillsOnGround||r.skillsOnGround.every(o=>Object.hasOwn(f.skills!,o.skill)));
    require(!r.weaponsOnGround||r.weaponsOnGround.every(o=>validGear(o.gear)));
  }
  return s;
}

const collections=['altars','restored','records','guardians','memorials','deliveries','aid','discoveries','owned','equipped','completed'] as const;
export function revive(s:Snapshot,c:Catalog){
  const j=new Journey(c.data);
  const {format,version,run,home,...fields}=s;
  Object.assign(j,fields);
  for(const name of collections)Object.assign(j,{[name]:new Set<string|number>(s[name])});
  j.home=Object.assign(new Legacy(c.book),home);j.home.guardianVictories=home.guardianVictories??{};j.maxFlasks=run?.maxFlasks??0;
  return j;
}
export function snapshot(j:Journey,g?:Expedition,map?:Chart):Snapshot{
  const {data,home,...state}=j;
  const active=g&&g.r.id!==-1?g:undefined,p=active?.arena.p;
  const refuge=active?.refuge;
  const saved={...state,format:'vortex.phaser',version:1,home,
    cells:refuge?j.cells:active?.cells??j.cells,fragments:refuge?j.fragments:active?.features.fragments??j.fragments,
    maxHp:p?.maxHp??j.maxHp,ranks:active?.f.modifiers?.ranks??j.ranks,
    gear:refuge?j.gear:p?.kit.map((id,i)=>{
      const item=active?.f.modifiers?.gear?.[i];return item?.id===id?item:{id,q:0,mods:[]};
    }),run:active&&p?{
      kingCorpse:active.kingCorpse,kingWall:active.wallHits||undefined,ascent:active.r.ascent,refuge:refuge?.state(),exitKey:active.hasExitKey?true:undefined,level:active.r.id,routeLayout:active.r.routeLayout==='classic'?undefined:active.r.routeLayout,kit:refuge?refuge.gear.map(item=>item.id):p.kit,skills:active.f.classInfo.skills,bench:active.checkpoint,
      hp:p.hp>0?p.hp:p.maxHp,flasks:p.hp>0?p.flasks:p.maxFlasks,maxFlasks:p.maxFlasks,slot:p.lastSlot,
      ammo:p.ammo,cooldowns:active.arena.skills.cooldowns,cleared:[...active.cleared],dead:[...active.rewards.defeated],
      used:active.features.objects.filter(o=>o.done).map(o=>o.key),found:[...active.transit.found],
      steps:active.steps,solved:active.solved,secretReward:active.secretReward?true:undefined,secretOffering:active.secretOffering?true:undefined,seal:active.features.seal,protected:active.features.protected,
      companion:active.features.companion,events:active.r.events,fog:map?.save()??[],
      exitDiscovered:map?.exitDiscovered?true:undefined,
      guildHoist:active.hoist&&active.hoistState.seen?active.hoistState:undefined,
      sites:active.sites.states.flatMap((s,i)=>s.claimed?[i]:[]),drops:active.rewards.drops,
      neutralRage:Object.fromEntries(active.arena.enemies.filter(e=>e.enraged&&!e.dead).map(e=>[e.spec.id,e.hp])),
      cacheBudget:active.r.routeLayout?.startsWith('compact-flat-biome')?true:undefined,
      skillsOnGround:active.skillsOnGround,
      weaponsOnGround:active.weaponLoot.drops
    }:undefined};
  for(const name of collections)Object.assign(saved,{[name]:[...j[name]]});
  return schema.parse(saved);
}

export function resumeQuery(s:Snapshot){
  const h=s.home,r=s.run,q=new URLSearchParams({[s.free?'lliure':'campanya']:'1',classe:h.role});
  if(r){
    q.set('mon',String(r.level));q.set('llavor',String(h.seed));q.set('ruta',s.completed.join(','));
    q.set('prova',String(h.trial));q.set('fractura',String(h.fracture));q.set('retorn',h.wins?'1':'0');
    q.set('j',r.kit[0]);q.set('k',r.kit[1]);q.set('e',r.skills[0]);q.set('r',r.skills[1]);
  }
  return q;
}
export function restoreEvents(r:Region,j:Journey,s:Checkpoint){
  if(s.events)r.events=s.events.map(o=>({...o,key:o.kind+':0',effect:'event',name:j.data.scenes[o.kind].title}));
}
export function restore(g:Expedition,s:Checkpoint,map?:Chart){
  const {arena:a,r,features:v}=g,p=a.p;
  const b=r.objects.find(o=>o.kind==='bench'&&o.x===s.bench[0]&&o.y===s.bench[1]);
  // Old saves parked at an already unlocked portal keep that access.
  g.hasExitKey=s.exitKey??(s.portal===true);
  g.checkpoint=b?[b.x,b.y]:r.start;g.setPosition(s.portal?r.portal:g.checkpoint);
  p.hp=p.shownHp=Math.min(p.maxHp,s.hp);p.flasks=Math.min(s.flasks,p.maxFlasks);p.lastSlot=s.slot;
  Object.assign(p.ammo,s.ammo);
  if(g.journey?.blackSunAmmo!==undefined&&g.f.weapons[blackSunId])p.ammo[blackSunId]=g.journey.blackSunAmmo;
  a.skills.cooldowns[0]=s.cooldowns[0];a.skills.cooldowns[1]=s.cooldowns[1];
  // Cleared ambushes were recorded in encounter order, the same order used
  // to append their chests. Restore them before marking opened chests.
  const shifted=s.cacheBudget?0:r.extraCacheSlots??0,originalLength=r.objects.length-shifted;
  const cleared=s.cleared.map(i=>i>=originalLength?i+shifted:i);
  for(const i of new Set(cleared))g.addAmbushChest(i);
  for(const i of cleared)if(r.objects[i]&&['chest','retired-cache','heart','boss','ambush','lore'].includes(r.objects[i].kind))g.cleared.add(i);
  g.restoreKingPassage(s.kingCorpse,s.kingWall);
  for(const k of s.dead)g.rewards.defeated.add(k);
  for(const e of a.enemies){
    if(g.rewards.defeated.has(e.spec.id)){e.hp=0;e.enter('dead',0);e.age=10}
    else if(e.passive&&s.neutralRage&&Object.hasOwn(s.neutralRage,e.spec.id)&&e.enrage(p.cx,false))
      e.hp=Math.min(e.maxHp,Math.max(1,s.neutralRage[e.spec.id]));
  }
  for(const o of v.objects)if(s.used.includes(o.key))o.done=true;
  const lift=g.hoist&&s.guildHoist;
  const seen=lift?lift.seen:0;
  g.hoistState={open:!!lift?.open&&!!(seen&2),seen};
  if(g.hoistState.open)rememberGuildHoist(g.journey);
  v.seal=s.seal;v.protected=s.protected;v.companion=s.companion;
  g.solved=s.solved;g.steps=s.steps;g.secretReward=s.secretReward??false;if(s.secretOffering)g.offerSecret();
  for(const i of s.found)if(r.secrets[i])g.transit.found.add(i);
  for(const i of s.sites)if(g.sites.states[i])g.sites.states[i].claimed=true;
  g.rewards.drops.push(...s.drops);
  g.skillsOnGround.push(...(s.skillsOnGround??[]).filter(o=>r.objects[o.index]?.kind==='chest'&&g.cleared.has(o.index)));
  g.weaponLoot.drops.push(...(s.weaponsOnGround??[]));
  if(s.refuge&&g.unlocked&&g.routes.includes(s.refuge.destination)&&g.journey?.gear){
    g.setPosition(r.portal);g.departure=true;
    new Refuge(g,s.refuge.destination,s.refuge);
  }
  map?.restore(s.fog,!!(s.exitDiscovered||s.refuge));
  g.say(r.ascent!==undefined?ascentArrival[r.ascent]:b?'Partida recuperada a la foguera':'Partida recuperada a l’entrada');
}
