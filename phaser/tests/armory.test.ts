import {readFileSync} from 'node:fs';
import {expect,it} from 'vitest';
import {Journey} from '../src/campaign/journey';
import {Legacy,initialWeapons} from '../src/narrative/history';
import {Refuge} from '../src/campaign/refuge';
import {blueprint,chestWeapon,unlockPrice} from '../src/progression/armory';
import {check,restore,revive,snapshot} from '../src/saves/snapshot';
import {Expedition,worldFixture} from '../src/world/expedition';
import {generateRegion} from '../src/world/generation';

const read=(path:string)=>JSON.parse(readFileSync('public/fixture/'+path+'.json','utf8'));
const rules=read('world/rules'),catalog={f:read('fixture'),data:rules.campaign,book:read('home/home')};
function start(){
  const j=new Journey(catalog.data);j.home=new Legacy(catalog.book);j.home.intro=true;
  const r=generateRegion(rules,0,415,undefined,'compact-flat');
  const g=new Expedition(worldFixture(catalog.f,r,new URLSearchParams()),r,'',j);
  return {g,r,j,h:j.home};
}

it('opens a currency chest atomically and shows its gold sparks without paying again',()=>{
  const {g,r}=start(),p=g.arena.p;
  const index=r.objects.findIndex(o=>o.kind==='chest'&&o.reward?.kind==='cells'&&!o.reward?.curse&&!o.reward?.vault_guard);
  expect(index).toBeGreaterThanOrEqual(0);
  const c=r.objects[index],value=c.reward!.n!;
  g.setPosition([c.x,c.y]);expect(g.use()).toBe(true);
  expect(g.cells).toBe(value);expect(g.cleared.has(index)).toBe(true);
  const origin=g.rewards.sparks(false);
  expect(origin.length).toBeGreaterThanOrEqual(2);
  expect(origin.every(o=>o.x===c.x&&o.y===c.y-19)).toBe(true);
  g.setPosition([c.x+50,c.y]);g.rewards.update(.10);
  expect(g.rewards.sparks(false).some(o=>o.x!==c.x)).toBe(true);
  expect(g.rewards.sparks(true).length).toBeLessThanOrEqual(3);
  for(let i=0;i<30;i++)g.rewards.update(.10);
  expect(g.rewards.sparks(false)).toHaveLength(0);
  expect(g.cells).toBe(value);
  expect(p.hp).toBeGreaterThan(0);
});

it('collects a defeated enemy once and resumes a pending ember flight after updating a save',()=>{
  const {g,j,h}=start(),e=g.arena.enemies.find(e=>(e.spec.cells??0)>0)!;
  expect(e).toBeDefined();
  g.arena.onKill!(e);g.arena.onKill!(e);
  expect(h.kills).toBe(1);expect(h.defeated['Beast_'+e.spec.sheet]).toBe(1);
  const original=g.rewards.drops[0].value;
  expect(g.cells).toBe(0);
  expect(g.rewards.sparks(false).length).toBeGreaterThan(1);
  const s=check(JSON.parse(JSON.stringify(snapshot(j,g))),catalog);
  const next=revive(s,catalog),r=generateRegion(rules,0,415,undefined,'compact-flat');
  const replay=new Expedition(worldFixture(catalog.f,r,new URLSearchParams()),r,'',next);
  restore(replay,s.run!);
  for(let i=0;i<30;i++)replay.rewards.update(.10);
  expect(replay.cells).toBe(original);expect(replay.rewards.drops).toHaveLength(0);
  replay.rewards.settle();
  expect(replay.cells).toBe(original);
});

it('makes a weapon eligible only after purchasing its blueprint, without granting an equipped copy',()=>{
  const {g,r,j,h}=start(),pool=Object.keys(g.f.weapons).filter(id=>!initialWeapons.includes(id));
  const pick=pool[0];
  expect(h.unlocked).not.toContain(pick);
  const from=(x:number)=>chestWeapon(g.f,h,pick,r.seed,r.id,x,320);
  expect(Array.from({length:100},(_,i)=>from(i*32))).not.toContain(pick);
  expect(blueprint(h,g.f,pick,unlockPrice(pick)-1).spent).toBe(0);
  for(const [i,o] of r.objects.entries())if(o.kind==='boss')g.cleared.add(i);
  g.setPosition(r.portal);
  expect(g.use()).toBe(false); // The forge cannot be reached without the key.
  const key=r.exitKey!;
  g.setPosition([key.x,key.y]);
  expect(g.use()).toBe(true);
  g.setPosition(r.portal);
  expect(g.use()).toBe(true);
  expect(g.departure).toBe(true);
  g.cells=500;const baseKit=g.arena.p.kit.slice();
  const refuge=new Refuge(g);
  expect(refuge.unlockWeapon(pick)).toBe('');
  expect(j.cells).toBe(500-unlockPrice(pick));
  expect(refuge.unlockWeapon(pick)).not.toBe('');
  expect(refuge.gear.map(g=>g.id)).toEqual(baseKit);
  expect(Array.from({length:100},(_,i)=>from(i*32))).toContain(pick);
  expect(refuge.reserve(75)).toBe('');
  expect(h.emberReserve).toBe(75);expect(j.cells).toBe(425-unlockPrice(pick));
  expect(refuge.reserve(-30)).not.toBe('');
  j.reset();
  const saved=check(JSON.parse(JSON.stringify(snapshot(j))),catalog);
  expect(revive(saved,catalog).home?.emberReserve).toBe(75);
  expect(revive(saved,catalog).home?.unlocked).toContain(pick);
  delete saved.home.emberReserve;
  expect(revive(check(saved,catalog),catalog).home?.emberReserve).toBe(0);
});
