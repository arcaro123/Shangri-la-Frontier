import {readFileSync} from 'node:fs';
import {expect,it} from 'vitest';
import {startFree,leaveFree,freeClass} from '../src/campaign/free';
import {Journey} from '../src/campaign/journey';
import {Legacy} from '../src/narrative/history';
import {generateRegion} from '../src/world/generation';
import {Expedition,worldFixture} from '../src/world/expedition';
import {fromQuery} from '../src/classes/loadout';
import {freeSlot,slot,Slots,Session} from '../src/saves/slots';
import {check,restore,revive,snapshot,restoreEvents,resumeQuery} from '../src/saves/snapshot';
import {type Resources} from '../src/saves/migrate';
import {lootPool,chestWeapon} from '../src/progression/armory';
import {addBlackSun,blackSunId} from '../src/weapons/black-sun';
import {addGuardianArms} from '../src/weapons/guardian-arms';

const fixture=(key:string)=>JSON.parse(readFileSync('public/fixture/'+key+'.json','utf8'));
const rules=fixture('world/rules');
const data=rules.campaign;
const c:Resources={rules,data,book:fixture('home/home'),f:addBlackSun(addGuardianArms(fixture('fixture')))};
const url='https://test.invalid/phaser/?lliure=1';
const seed=31749;
function free(level=0){
  const j=startFree(c,'tanc',seed);
  const q=new URLSearchParams({classe:'tanc',lliure:'1'});
  const r=generateRegion(rules,level,seed,j,'compact-flat-biome');
  const g=new Expedition(worldFixture(fromQuery(c.f,q),r,q),r,'',j);
  return {r,g,j};
}

it('uses only three classes and exposes every armory item without changing campaign unlocks',()=>{
  expect(Object.keys(c.f.classes!).filter(freeClass)).toEqual(['espadatxi','tanc','arquer']);
  const {j}=free();
  const campaign=new Legacy(c.book);
  expect(lootPool(c.f,j.home)).toEqual(Object.keys(c.f.weapons));
  expect(lootPool(c.f,campaign)).not.toContain(blackSunId);
  let rare=false;
  for(let i=0;i<600;i++)if(chestWeapon(c.f,j.home,'espasa',seed+i,0,500,700)===blackSunId)rare=true;
  expect(rare).toBe(true);
});

it('serializes and restores the free slot independently of campaign, preserving flasks and loot',()=>{
  const {j,g,r}=free();
  const db=new Map<string,string>(),port={
    getItem:(k:string)=>db.get(k)??null,setItem:(k:string,v:string)=>{db.set(k,v)},removeItem:(k:string)=>{db.delete(k)}
  };
  const campaign=new Journey(data);campaign.home=new Legacy(c.book);campaign.home.intro=true;
  const campaignSlots=new Slots(c,port),slots=new Slots(c,port,freeSlot);
  campaignSlots.write(snapshot(campaign));const original=db.get(slot.active);
  g.arena.p.flasks=0;g.cells=77;
  j.blackSunAmmo=1;
  g.setPosition(r.start);
  const s=new Session(slots);s.save(j,g);
  const saved=slots.read()!;
  expect(saved.free).toBe(true);expect(saved.run?.flasks).toBe(0);
  expect(saved.blackSunAmmo).toBe(1);
  expect(db.get(slot.active)).toEqual(original);
  expect(()=>campaignSlots.write(saved)).toThrow('altre mode');
  expect(()=>check({...saved,home:{...saved.home,role:'mag'}},c)).toThrow();
  const q=resumeQuery(saved),revived=revive(saved,c);
  expect(q.has('campanya')).toBe(false);expect(q.get('lliure')).toBe('1');
  const next=generateRegion(rules,0,seed,revived,'compact-flat-biome');
  restoreEvents(next,revived,saved.run!);
  const n=new Expedition(worldFixture(fromQuery(c.f,q),next,q),next,'',revived);
  restore(n,saved.run!);
  expect(n.cells).toBe(77);expect(n.arena.p.flasks).toBe(0);
  expect(n.arena.p.ammo[blackSunId]).toBe(1);
  expect(slots.clearFree()).toBe(true);
  expect(slots.read()).toBeUndefined();expect(db.get(slot.active)).toEqual(original);
});

it('does not refill at a campfire or from a wandering NPC, only when crossing to another level',()=>{
  const {r,g,j}=free();
  const p=g.arena.p;
  p.flasks=0;
  const bench=r.objects.find(o=>o.kind==='bench')!;
  g.setPosition([bench.x,bench.y]);
  expect(g.use()).toBe(true);expect(p.flasks).toBe(0);
  for(const npc of g.features.objects.filter(o=>o.event?.npc)){
    expect(npc.event?.choices.some(choice=>choice.effect==='flask')).toBe(false);
  }
  expect(g.sites.states.some(site=>site.mechanic==='supply')).toBe(false);
  for(const [i,o] of r.objects.entries())if(o.kind==='boss')g.cleared.add(i);
  g.hasExitKey=true;g.departure=true;p.hp=44;g.cells=59;j.blackSunAmmo=1;
  const nextId=g.routes[0],href=leaveFree(g,nextId,url)!;
  expect(href).toContain('lliure=1');expect(href).not.toContain('santuari');
  expect(j.completed.has(r.id)).toBe(true);
  expect(leaveFree(g,nextId,url)).toBeUndefined();
  const q=new URL(href).searchParams,n=generateRegion(rules,nextId,seed,j,'compact-flat-biome');
  const x=new Expedition(worldFixture(fromQuery(c.f,q),n,q),n,q.get('ruta')!,j);
  expect(x.arena.p.flasks).toBe(x.arena.p.maxFlasks);
  expect(x.arena.p.hp).toBe(44+(data.bonuses[nextId][0]==='health'?data.bonuses[nextId][1]:0));
  expect(x.arena.p.ammo[blackSunId]).toBe(1);
  expect(x.refuge).toBeUndefined();
});
it('puts at least one encounter with a walking NPC on both routes in every biome',()=>{
  for(const layout of ['compact-flat-biome','compact-flat-biome-alt'] as const)for(let id=0;id<8;id++){
    const j=startFree(c,'arquer',seed);
    const r=generateRegion(rules,id,seed,j,layout);
    expect(r.events?.some(o=>data.scenes[o.kind]?.npc),id+' / '+layout).toBe(true);
  }
},20000);
