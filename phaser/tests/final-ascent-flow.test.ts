import {readFileSync} from 'node:fs';
import {expect,it} from 'vitest';
import {ascentCheckpoint,nextAscent} from '../src/campaign/final-ascent';
import {Journey} from '../src/campaign/journey';
import {Legacy} from '../src/narrative/history';
import {Slots,Session,slot} from '../src/saves/slots';
import {restore,revive,snapshot} from '../src/saves/snapshot';
import {Expedition,worldFixture} from '../src/world/expedition';
import {finalAscentRegion} from '../src/world/final-ascent-region';
import {generateRegion} from '../src/world/generation';
import {biomeLayout} from '../src/world/region';
import {fromQuery} from '../src/classes/loadout';
import type {Resources} from '../src/saves/migrate';
import type {Input} from '../src/core/types';

const fixture=(name:string)=>JSON.parse(readFileSync('public/fixture/'+name+'.json','utf8'));
const rules=fixture('world/rules');
const c:Resources={rules,book:fixture('home/home'),f:fixture('fixture'),data:rules.campaign};
const q=new URLSearchParams('classe=tanc&j=gran&k=tom_llamps&e=gel&r=cura');
const idle:Input={held:new Set(),pressed:new Set()};
function build(r:ReturnType<typeof generateRegion>,j:Journey){
  return new Expedition(worldFixture(fromQuery(c.f,q),r,q),r,'0,1,3,6',j,true);
}
function prepare(){
  const raw=new Map<string,string>(),j=new Journey(c.data),home=j.home=new Legacy(c.book);
  home.intro=true;home.seed=31750;home.role='tanc';
  for(const i of [0,1,3,6])j.completed.add(i);
  const r=generateRegion(rules,5,home.seed,new Journey(c.data),biomeLayout(1));
  const g=build(r,j);
  const slots=new Slots(c,{getItem:k=>raw.get(k)??null,setItem:(k,v)=>void raw.set(k,v)});
  return {g,r,j,home,session:new Session(slots),raw,slots};
}
function defeat(g:Expedition){
  for(const [i,o] of g.r.objects.entries())if(o.kind==='boss')g.cleared.add(i);
  g.setPosition(g.r.portal);
  expect(g.use()).toBe(true);
}

it('opens the new climb only after defeating the King and using the unlocked portal, never in free mode',()=>{
  const {g,j}=prepare();
  expect(nextAscent(g)).toBeUndefined();
  g.setPosition(g.r.portal);
  expect(g.use()).toBe(false);
  defeat(g);
  expect(nextAscent(g)).toBe(0);
  j.free=true;
  expect(nextAscent(g)).toBeUndefined();
});

it('carries real gear, skills, ammo, health, fragments and fights into each fresh saved stage',()=>{
  const {g,r,j,home,session,slots}=prepare();
  defeat(g);
  const p=g.arena.p;p.hp-=16;p.flasks=1;p.ammo[p.kit[1]]=3;
  g.f.modifiers={...g.f.modifiers,gear:[{id:p.kit[0],q:2,mods:[]},{id:p.kit[1],q:1,mods:[]}]};
  g.cells=175;g.features.fragments=12;
  let previous=g;
  for(const stage of [0,1,2] as const){
    const map=finalAscentRegion(r,stage),save=ascentCheckpoint(previous,stage,map.start);
    expect(save.run?.cleared).toEqual([]);
    expect(save.run?.dead).toEqual([]);
    expect(save.run?.hp).toBe(p.hp);
    expect(save.run?.flasks).toBe(1);
    expect(save.run?.ammo[p.kit[1]]).toBe(3);
    expect(save.fragments).toBe(12);
    expect(save.home.wins).toBe(0);
    session.stage(j,save);
    const reloaded=slots.read()!,player=revive(reloaded,c),current=build(map,player);
    restore(current,reloaded.run!);
    expect(reloaded.run?.ascent).toBe(stage);
    expect(current.arena.p.kit).toEqual(p.kit);
    expect(current.arena.p.hp).toBe(p.hp);
    expect(current.arena.p.maxFlasks).toBe(p.maxFlasks);
    expect(current.f.modifiers?.gear).toEqual(g.f.modifiers.gear);
    expect(current.f.classInfo.skills).toEqual(g.f.classInfo.skills);
    expect(current.r.objects.some(o=>o.kind==='boss')).toBe(false);
    current.setPosition(map.portal);
    expect(current.use()).toBe(true);
    expect(nextAscent(current)).toBe(stage===2?undefined:stage+1);
    previous=current;
  }
  expect(home.wins).toBe(0);
  const player=previous.journey!;
  expect(player.home!.finishAtSanctuary(player,previous.features.fragments)).toBe('main');
  expect(player.home!.wins).toBe(1);
  expect(snapshot(player).run).toBeUndefined();
});

it.each([0,1,2] as const)('a missed jump in stage %s costs health but restores the last standing place',stage=>{
  const {j,r}=prepare();
  const map=finalAscentRegion(r,stage),g=build(map,j),p=g.arena.p;
  for(let i=0;i<6;i++)g.step(1/60,idle);
  const hp=p.hp,[x,y]=map.start;
  const forward=stage===1?'left':'right';
  const move:Input={held:new Set([forward]),pressed:new Set()};
  for(let i=0;i<260&&p.hp===hp;i++)g.step(1/60,move);
  expect(p.hp).toBeLessThan(hp);
  expect(Math.abs(p.cx-x)).toBeLessThan(315);
  expect(Math.abs(p.y+p.h-y)).toBeLessThan(2);
});

it('a stale portal checkpoint stays valid, and an ascent stage cannot be imported into free mode',()=>{
  const {g,r,j,slots,raw}=prepare();
  g.setPosition(r.portal);
  slots.write(snapshot(j,g));
  expect(slots.read()!.run?.ascent).toBeUndefined();
  const save=ascentCheckpoint(g,0,finalAscentRegion(r,0).start);
  raw.set(slot.active,JSON.stringify({...save,free:true}));
  expect(()=>slots.read()).toThrow();
});
