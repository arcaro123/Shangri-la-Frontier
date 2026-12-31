import {readFileSync} from 'node:fs';
import {expect,it} from 'vitest';
import {Journey} from '../src/campaign/journey';
import {Legacy,type Book} from '../src/narrative/history';
import {build,learn,reason,restoreCost} from '../src/progression/guild';
import {Expedition,worldFixture} from '../src/world/expedition';
import {generateRegion} from '../src/world/generation';
import type {Fixture} from '../src/core/types';
const data=(name:string)=>JSON.parse(readFileSync('public/fixture/'+name+'.json','utf8'));
const book:Book=data('home/home'),rules=data('world/rules'),base:Fixture=data('fixture');
function setup(){
  const j=new Journey(rules.campaign),h=j.home=new Legacy(book);
  return {j,h};
}
it('restores rooms with the Bram discount and charges projects only once',()=>{
  const {j,h}=setup();
  expect(h.residents('luma')).toBe(false);expect(restoreCost(j)).toBe(2);
  h.greet(j,'bram');h.greet(j,'bram');expect(j.trust.bram).toBe(1);
  expect(h.listen(j,'bram')).toBeTruthy();expect(h.listen(j,'bram')).toBe('');
  j.trust.bram=3;j.fragments=3;
  expect(build(j,'hall')).toBe(true);expect(h.residents('luma')).toBe(true);
  expect(build(j,'garden')).toBe(false);j.aid.add('garden');
  expect(build(j,'garden')).toBe(true);expect(j.fragments).toBe(0);
  j.fragments=50;expect(build(j,'garden')).toBe(false);
  for(let i=0;i<5;i++)build(j,'hall');
  expect(h.restoration).toBe(3);expect(j.fragments).toBe(42);
});
it('grants each campaign marker and exploration link exactly once',()=>{
  const {j,h}=setup();
  expect(h.claim(j,'origins')).toBe(false);
  let total=0;
  for(let id=0;id<8;id++){total+=h.record(j,id);h.found.push(id);expect(h.record(j,id)).toBe(0)}
  expect(total).toBe(11);
  for(const [key] of book.quests){expect(h.claim(j,key)).toBe(true);expect(h.claim(j,key)).toBe(false)}
  expect(j.fragments).toBe(11);expect(h.canPlay(1)).toBe(false);
  h.win(j);expect(h.canPlay(1)).toBe(true);expect(h.canPlay(2)).toBe(false);
  j.reset();h.trial=1;h.win(j);h.win(j);expect(j.fragments).toBe(17);
  expect(h.canPlay(2)).toBe(true);expect(h.wins).toBe(2);
});
it('all four outcomes follow the order of the original missions',()=>{
  const {j,h}=setup();
  expect(h.ending(j)).toBe('main');
  expect(h.choose(j,'iora',0)).toBe(false);
  for(let id=0;id<8;id++)j.records.add(id);
  h.restoration=3;j.spring=true;j.deliveries.add('traveler');
  for(const key of ['iora','bram'])expect(h.choose(j,key,0)).toBe(true);
  expect(h.ending(j)).toBe('alternative');
  expect(h.choose(j,'bram',1)).toBe(false);
  j.memorials.add(0);
  for(const key of ['luma','orun'])expect(h.choose(j,key,1)).toBe(true);
  expect(h.ending(j)).toBe('secret');
  for(const id of [1,4,7])j.guardians.add(id);
  h.choose(j,'neri',0);j.memorials.add(7);
  expect(h.win(j)).toBe('complete');
  expect(h.choose(j,'bram',1)).toBe(true);
  expect(h.choose(j,'bram',0)).toBe(false);
  j.reset();expect(h.endings).toEqual(['complete']);expect(j.records.size).toBe(8);
});
for(const key of Object.keys(book.books))it('enforces prerequisites and exclusive techniques for '+key,()=>{
  const {j,h}=setup();j.fragments=500;
  if(key!=='paths')h.unlocked.push(key);
  expect(learn(j,key,1)).toBe(false);
  if(key!=='paths')expect(learn(j,key,0)).toBe(false);
  h.mastery[key]=36;
  book.books[key].forEach((_,i)=>{
    if(i===4&&key!=='paths'){expect(reason(j,key,i)).toContain('triada');return}
    expect(learn(j,key,i)).toBe(true);expect(learn(j,key,i)).toBe(false);
  });
});
it('connects skill paths, projects and field rewards to a new expedition',()=>{
  const {j,h}=setup();h.paths.espadatxi=book.paths.espadatxi[0][1];h.projects=['garden','forge'];
  const r=generateRegion(rules,0,415,j);
  const g=new Expedition(worldFixture(base,r,new URLSearchParams()),r,'',j);
  expect(g.f.modifiers?.guild?.effect).toBe(h.paths.espadatxi);
  expect(g.f.modifiers?.gear?.[0].q).toBe(1);
  const [shard]=g.rewards.shards;
  g.setPosition([shard.x,shard.y+24]);g.rewards.update();g.rewards.update();
  expect(g.features.fragments).toBe(1);expect(h.shards).toContain(shard.key);
  const e=g.arena.enemies[0];e.lastWeapon='espasa';g.arena.onKill!(e);g.arena.onKill!(e);
  expect(h.mastery.espasa).toBe(1);
  j.cells=300;j.mutations.push('test');j.reset();
  expect([j.cells,j.mutations.length,h.mastery.espasa]).toEqual([0,0,1]);
});
it('limits hall loading to player animations',()=>{
  const {h}=setup();
  const f=worldFixture(base,h.region(),new URLSearchParams());
  expect(Object.keys(f.art).every(name=>name.startsWith('player_'))).toBe(true);
  expect(f.art.player_run).toBeGreaterThan(0);
});
for(let n=0;n<8;n++)it('keeps needed field, ambush and summon art in biome '+n,()=>{
  const {j}=setup();
  const r=generateRegion(rules,n,31749,j);
  const f=worldFixture(base,r,new URLSearchParams());
  const ids=new Set([...r.enemies,...r.objects.flatMap(o=>o.wave??[])].map(e=>e.id));
  if(r.objects.some(o=>o.id==='SpiderQueen'))ids.add('Spider');
  if(r.objects.some(o=>o.id==='ArchMage'))ids.add('Flyer');
  for(const id of ids){
    const sheet=base.roster![id].sizes.mitja.sheet;
    for(const [role,count] of Object.entries(f.clips[sheet])){
      const key=sheet+'_'+role;
      expect(f.art[key]??f.art['motion/'+key]).toBe(count);
    }
  }
});

it('settles the ending and its rewards before resetting the expedition',()=>{
  const {j,h}=setup();
  h.intro=true;
  h.restoration=2;h.decisions={iora:0,bram:0};j.deliveries.add('traveler');
  j.choices.push({kind:'traveler',biome:1,choice:0});
  j.completed.add(4);j.records.add(3);j.fragments=2;
  j.cells=300;j.blackSunAmmo=1;
  expect(h.finishAtSanctuary(j,11)).toBe('alternative');
  expect(h.endings).toEqual(['alternative']);
  expect(h.wins).toBe(1);
  expect(h.unlockedFracture).toBe(1);
  expect(j.fragments).toBe(11+2+book.trials[h.trial][2]);
  expect(j.completed.size).toBe(0);
  expect(j.records.has(3)).toBe(true);
  expect([j.cells,j.choices.length,j.blackSunAmmo]).toEqual([0,0,undefined]);
});
