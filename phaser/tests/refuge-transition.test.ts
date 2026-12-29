import {readFileSync} from 'node:fs';
import {expect,it} from 'vitest';
import {Journey} from '../src/campaign/journey';
import {Refuge} from '../src/campaign/refuge';
import {Legacy,type Book} from '../src/narrative/history';
import {check,restore,revive,snapshot} from '../src/saves/snapshot';
import {Expedition,worldFixture} from '../src/world/expedition';
import {generateRegion} from '../src/world/generation';
import type {Rules} from '../src/world/generation/room';
import type {Fixture} from '../src/core/types';

const read=(file:string)=>JSON.parse(readFileSync('public/fixture/'+file+'.json','utf8'));
const f:Fixture=read('fixture'),rules:Rules=read('world/rules'),book:Book=read('home/home');
const catalog={f,book,data:rules.campaign};
function make(j:Journey,id=0){
  const r=generateRegion(rules,id,31749,new Journey(j.data));
  const setup=worldFixture(f,r,new URLSearchParams());
  if(j.gear)setup.kit=[j.gear[0].id,j.gear[1].id];
  return new Expedition(setup,r,[...j.completed].join(','),j,true);
}
function pending(){
  const j=new Journey(rules.campaign);j.home=new Legacy(book);j.home.seed=31749;
  const g=make(j);
  g.hasExitKey=true;
  g.r.objects.forEach((o,i)=>{if(o.kind==='boss')g.cleared.add(i)});
  g.setPosition(g.r.portal);g.cells=1000;j.benefits.delivery=20;
  expect(g.use()).toBe(true);
  return g;
}

it('closing the route picker does not mark the level completed or settle a delivery',()=>{
  const g=pending();
  g.departure=false;
  expect(g.journey!.completed.size).toBe(0);
  expect(g.journey!.benefits.delivery).toBe(20);
  expect(snapshot(g.journey!,g).run?.refuge).toBeUndefined();
  expect(g.use()).toBe(true);
});

it('reloads in the same safe room with service state, chosen route and delivery already paid',()=>{
  const g=pending(),j=g.journey!,destination=g.routes.at(-1)!;
  const h=new Refuge(g,destination);
  expect(j.cells).toBe(1020);
  expect(h.renew()).toBe('');
  expect(h.forge(0)).toBe('');
  const offer=h.offers.findIndex(o=>o.item.id!==h.gear[0].id);
  expect(h.buy(offer,1)).toBe('');
  const saved=check(snapshot(j,g),catalog);
  expect(saved.completed).not.toContain(g.r.id);
  const resumed=revive(saved,catalog),g2=make(resumed);
  restore(g2,saved.run!);
  expect(g2.departure).toBe(true);
  expect(g2.arena.p.cx).toBe(g.r.portal[0]);
  expect(g2.refuge?.destination).toBe(destination);
  expect(g2.refuge?.gear).toEqual(h.gear);
  expect(g2.refuge?.state()).toStrictEqual(h.state());
  expect(resumed.cells).toBe(j.cells);
  expect(resumed.benefits.delivery).toBeUndefined();
  expect(g2.refuge?.buy(offer,1)).not.toBe('');
  expect(g2.refuge?.renew()).not.toBe('');
  const [type,amount]=j.data.bonuses[destination];
  expect(g2.refuge?.leave(destination)).toBe(true);
  expect(g2.refuge?.leave(destination)).toBe(false);
  expect(make(resumed,destination).cells).toBe(j.cells+(type==='cells'?amount:0));
});

it('saves and restores a later refuge with the guardian beaten and no key required',()=>{
  const j=new Journey(rules.campaign);j.home=new Legacy(book);j.completed.add(0);
  const g=make(j,1);
  expect(g.r.exitKey).toBeUndefined();
  g.setPosition(g.r.portal);
  expect(g.use()).toBe(false);
  g.r.objects.forEach((o,i)=>{if(o.kind==='boss')g.cleared.add(i)});
  expect(g.use()).toBe(true);
  const home=new Refuge(g);
  const s=check(snapshot(j,g),catalog);
  expect(s.run!.exitKey).toBeUndefined();
  const next=make(revive(s,catalog),1);
  restore(next,s.run!);
  expect(next.refuge?.destination).toBe(home.destination);
});
