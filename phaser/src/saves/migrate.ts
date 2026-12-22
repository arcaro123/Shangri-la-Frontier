import {z} from 'zod';
import {generateRegion,spawnKeys} from '../world/generation';
import type {Rules} from '../world/generation/room';
import {Journey} from '../campaign/journey';
import {Legacy} from '../narrative/history';
import {snapshot,readJSON,check,type Catalog,type Snapshot} from './snapshot';

const token=z.string().regex(/^[A-Za-z0-9_:.-]{1,96}$/);
const ids=z.array(token),num=z.number().finite().nonnegative(),count=num.int().max(1e9);
const level=count.max(7),levels=z.array(level);
const pair=z.tuple([num,num]),keys=z.array(z.tuple([level,count]));
const meta=z.object({
  fragments:count,unlocked:ids,restoration:count.max(3),found_shards:ids.default([]),
  mastery:z.record(count).default({}),engravings:z.record(ids).default({}),
  weapon_branches:z.record(ids).default({}),npc_memory:z.record(z.object({
    trust:z.number().int().min(-10).max(10).optional(),story_stage:count.max(4).optional()
  })).default({}),relics:z.object({owned:ids.optional(),equipped:ids.optional()}).default({}),
  longquest:z.object({
    found:levels.optional(),claimed:ids.optional(),cleared:levels.optional(),wins:z.array(z.unknown()).optional(),
    exploration_v2:z.object({records:levels.optional(),guardians:levels.optional()}).optional(),
    narrative_v3:z.object({choices:z.record(z.string()).optional(),endings:ids.optional()}).optional(),
    encounters_v2:z.object({memorials:levels.optional(),deliveries:ids.optional(),spring_restored:z.boolean().optional()}).optional(),
    vortex_guild_v2:z.object({projects:ids.optional(),paths:z.record(count).optional()}).optional(),
    vortex_encounters_v2:z.object({aid:ids.optional(),discoveries:ids.optional()}).optional(),
    vortex_attunement_codex_v1:z.object({levels:levels.optional()}).optional(),
    vortex_fracture_v2:z.object({unlocked:count.max(5).optional(),mastery:ids.optional()}).optional(),
    landmarks_m4:z.object({restored:ids.optional()}).optional()
  }).default({})
});
const nativeRun=z.object({
  layout:count.optional(),seed:z.number().int().min(0).max(4294967295),level,cls:token,
  weapons:z.tuple([token,token]),skills:z.tuple([token,token]),bench:z.tuple([level,num,num]),
  hp:num.optional(),max_hp:num.positive(),flasks:count.optional(),max_flasks:count.max(100),cells:count,
  secrets:z.array(count).optional(),explored:z.array(z.string()).optional(),killed:keys.optional(),collected:keys.optional(),
  trial:count.max(2).optional(),cur:count.max(1).optional(),deaths:count.optional(),run_kills:count.optional(),
  scrolls:z.tuple([count,count,count]).optional(),dmg_lvl:count.optional(),bosses:ids.optional(),
  ammo:z.record(num).optional(),skill_timers:pair.optional(),sanct:level.nullish(),
  expedition_state:z.object({
    vortex_route_v2:levels.optional(),vortex_fracture_v2:count.max(5).optional(),
    vortex_attunements_v1:z.record(token).optional(),
    vortex_refuge_v2:z.object({mutations:ids.optional()}).optional(),
    vortex_gear_v2:z.object({slots:z.array(z.object({id:token,q:count.max(4),mods:ids})).optional()}).optional()
  }).default({})
});
export interface Resources extends Catalog{rules:Rules}
function copyMeta(j:Journey,value:unknown,c:Resources){
  const m=meta.parse(value),h=j.home!,d=c.book,l=m.longquest,g=l.vortex_guild_v2;
  j.fragments=m.fragments;h.restoration=m.restoration;h.shards=m.found_shards;
  h.unlocked=[...new Set([...h.unlocked,...m.unlocked.filter(k=>Object.hasOwn(c.f.weapons,k))])];
  for(const key of Object.keys(d.books)){
    if(key in m.mastery)h.mastery[key]=Math.min(36,m.mastery[key]);
    if(key in m.engravings)h.engravings[key]=m.engravings[key].filter(id=>d.books[key].some(n=>n.effect===id));
    if(key in m.weapon_branches)h.branches[key]=m.weapon_branches[key].filter(k=>['power','tempo'].includes(k)).slice(0,3);
  }
  for(const [key,p] of Object.entries(m.npc_memory))if(d.people[key]){
    j.trust[key]=p.trust??0;h.stories[key]=p.story_stage??0;
  }
  for(const id of m.relics.owned??[])if(c.data.relics.some(([k])=>id===k))j.owned.add(id);
  for(const id of m.relics.equipped??[])if(j.owned.has(id))j.equipped.add(id);
  for(const id of l.exploration_v2?.records??[])j.records.add(id);
  for(const id of l.exploration_v2?.guardians??[])j.guardians.add(id);
  for(const id of l.encounters_v2?.memorials??[])j.memorials.add(id);
  for(const id of l.encounters_v2?.deliveries??[])j.deliveries.add(id);
  j.spring=!!l.encounters_v2?.spring_restored;
  for(const id of l.vortex_attunement_codex_v1?.levels??[])j.altars.add(id);
  for(const id of l.vortex_encounters_v2?.aid??[])j.aid.add(id);
  for(const id of l.vortex_encounters_v2?.discoveries??[])j.discoveries.add(id);
  for(const id of l.landmarks_m4?.restored??[])j.restored.add(id);
  h.wins=l.wins?.length??0;h.trials=l.cleared??[];h.found=l.found??[];h.claims=l.claimed??[];
  h.endings=l.narrative_v3?.endings??[];h.projects=g?.projects??[];
  h.unlockedFracture=Math.max(Number(h.wins>0),l.vortex_fracture_v2?.unlocked??0);
  h.fractureAwards=(l.vortex_fracture_v2?.mastery??[]).filter(s=>/^fracture:[0-5]$/.test(s)).map(s=>Number(s.at(-1)));
  for(const [key,i] of Object.entries(g?.paths??{}))if(d.paths[key]?.[i])h.paths[key]=d.paths[key][i][1];
  for(const [key,[id]] of Object.entries(d.decisions)){
    const choice=l.narrative_v3?.choices?.[id];
    if(choice==='share'||choice==='preserve'){h.decisions[key]=Number(choice==='preserve');if(!h.wins)h.changed[key]=0}
  }
}
function copyRun(s:Snapshot,value:unknown,c:Resources,notes:string[]){
  const d=nativeRun.parse(value),x=d.expedition_state,h=s.home;
  if(!Object.hasOwn(c.book.paths,d.cls))throw Error('Classe desconeguda');
  const id=d.sanct??d.bench[0],compatible=d.layout===4;
  if(d.sanct==null&&d.level!==id)throw Error('La foguera no correspon al bioma');
  const r=generateRegion(c.rules,id,d.seed);
  h.role=d.cls;h.seed=d.seed;h.attempts=Math.max(1,h.wins+1);
  h.trial=d.trial??0;h.fracture=x.vortex_fracture_v2??0;
  if(h.fracture)h.trial=0;
  h.kills=d.run_kills??0;h.defeats=d.deaths??0;
  h.unlocked=[...new Set([...h.unlocked,...d.weapons])];
  s.maxHp=d.max_hp;s.cells=d.cells;s.damage=d.dmg_lvl??0;s.scrolls=d.scrolls??[0,0,0];
  s.completed=[...new Set(x.vortex_route_v2??[])].filter(n=>n!==id);
  s.mutations=x.vortex_refuge_v2?.mutations??[];
  s.gear=x.vortex_gear_v2?.slots;
  for(const k of Object.values(x.vortex_attunements_v1??{}))if(['ritme','valor','guarda','flux','arcana'].includes(k))s.ranks[k]=Math.min(3,(s.ranks[k]??0)+1);
  const bench=r.objects.find(o=>o.kind==='bench'&&o.x===d.bench[1]&&o.y===d.bench[2]);
  if(!compatible||!bench)notes.push('El punt de retorn serà l’entrada del bioma.');
  if(!compatible)notes.push('El format antic no permet reutilitzar el mapa ni els identificadors de les baixes.');
  if(d.sanct!=null)notes.push('El refugi es reprendrà al portal del bioma completat.');
  let boss=0;
  const cleared:number[]=[];
  r.objects.forEach((o,i)=>{
    if(o.kind==='boss'){
      const key=o.id==='DragonBoss'?'boss1':o.id==='KingBoss'?'boss2':'b'+id+'_'+boss;
      boss++;if(d.sanct!=null||d.bosses?.includes(key))cleared.push(i);
    }
    if(compatible&&['heart','chest'].includes(o.kind)&&d.collected?.some(([n,k])=>n===id&&k===spawnKeys.get(o)))cleared.push(i);
  });
  const dead=compatible?r.enemies.flatMap((e,i)=>d.killed?.some(([n,k])=>n===id&&e.key===k)?['field-'+i]:[]):[];
  s.run={level:id,kit:d.weapons,skills:d.skills,bench:compatible&&bench?[bench.x,bench.y]:r.start,slot:d.cur??0,
    hp:Math.min(d.max_hp,Math.max(1,d.hp??d.max_hp)),maxFlasks:d.max_flasks,flasks:Math.min(d.max_flasks,d.flasks??d.max_flasks),
    ammo:d.ammo??{},cooldowns:d.skill_timers??[0,0],cleared,dead,used:[],found:compatible?d.secrets??[]:[],
    steps:[],solved:false,seal:false,protected:false,companion:false,fog:compatible?d.explored??[]:[],sites:[],drops:[],
    portal:d.sanct!=null};
  notes.push('Els combats en curs, els objectes a terra i les trobades temporals es regeneren.');
}

/** Manual file selection is the only bridge to Pygame. No native storage
 * key or source file is opened here. Staging never writes to the browser. */
export function stage(raw:string[],c:Resources){
  if(!raw.length||raw.length>2)throw Error('Tria un fitxer de Phaser o fins a dos de Pygame.');
  const values=raw.map(readJSON);
  const obj=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
  if(values.length===1&&obj(values[0])&&'format' in values[0])return {save:check(values[0],c),notes:['Còpia de Phaser verificada.']};
  const profiles=values.filter(v=>obj(v)&&'unlocked' in v),runs=values.filter(v=>obj(v)&&'weapons' in v);
  if(profiles.length>1||runs.length>1||profiles.length+runs.length!==values.length)throw Error('Format de desament desconegut.');
  const j=new Journey(c.data);j.home=new Legacy(c.book);j.home.intro=true;
  const notes:string[]=[];
  if(profiles.length)copyMeta(j,profiles[0],c);else notes.push('Falta meta.json. Els desbloquejos permanents es reconstruiran només amb les armes actuals i les inicials.');
  const save=snapshot(j);
  if(runs.length)copyRun(save,runs[0],c,notes);
  if(!runs.length)notes.push('Es recuperarà el progrés permanent al santuari.');
  return {save:check(save,c),notes};
}
