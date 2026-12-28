import {readFileSync} from 'node:fs';
import {describe,expect,it} from 'vitest';
import type {Fixture} from '../src/core/types';
import {generateRegion} from '../src/world/generation';
import type {Rules} from '../src/world/generation/room';
import {Expedition,worldFixture} from '../src/world/expedition';
import {Journey} from '../src/campaign/journey';
import {Refuge,stock} from '../src/campaign/refuge';
import {featureFrame} from '../src/rendering/feature-view';

const load=(name:string)=>JSON.parse(readFileSync('phaser-audit/'+name+'.json','utf8'));
const base:Fixture=load('fixture');
const rules:Rules=JSON.parse(readFileSync('public/fixture/world/rules.json','utf8'));
function fresh(){return new Journey(rules.campaign)}
function start(j=fresh(),id=0,seed=42,history=''){
  const r=generateRegion(rules,id,seed,j);
  const f=worldFixture(base,r,new URLSearchParams());
  if(j.gear)f.kit=[j.gear[0].id,j.gear[1].id];
  return new Expedition(f,r,history,j);
}
function refuge(g:Expedition){
  g.r.objects.forEach((o,i)=>{if(o.kind==='boss')g.cleared.add(i)});
  g.setPosition(g.r.portal);
  expect(g.use()).toBe(true);
  return new Refuge(g);
}

describe('Native encounter choices and refuge stock',()=>{
  const examples=load('encounters') as {kind:string;index:0|1;rich:boolean;expected:{done:boolean}}[];
  for(const {kind,index,rich,expected} of examples)it(kind+' option '+index+' with '+(rich?'supplies':'empty purse'),()=>{
    const j=fresh(),r=generateRegion(rules,0,42,j);
    const [spot]=r.events!;
    r.events=[{...spot,kind,key:kind+':0'}];
    const g=new Expedition(worldFixture(base,r,new URLSearchParams()),r,'',j);
    const a=g.arena,p=a.p;
    a.enemies.length=0;
    g.cells=rich?120:0;p.hp=rich?50:100;p.flasks=rich?0:2;
    g.setPosition([spot.x,spot.y]);
    const o=g.features.objects.find(o=>o.event)!;
    const {frames}=JSON.parse(readFileSync('public/fixture/world/land-'+r.theme+'.json','utf8'));
    expect(frames[featureFrame(o)]).toBeDefined();
    expect(frames['vignette-'+o.event!.scene]).toBeDefined();
    expect(g.use()).toBe(true);
    g.features.resolve(2);
    expect(j.choices).toHaveLength(0);
    expect(g.use()).toBe(true);
    expect(g.features.resolve(index)==='').toBe(expected.done);
    expect({done:o.done,cells:g.cells,hp:p.hp,flasks:p.flasks,fragments:g.features.fragments,
      radii:g.features.reveals.map(v=>v.radius),benefits:j.benefits,companion:g.features.companion,
      owned:[...j.owned],spring:j.spring,memorials:[...j.memorials],trust:j.trust}).toStrictEqual(expected);
    if(expected.done){
      expect(frames[featureFrame(o)]).toBeDefined();
      g.features.resolve(index);
      expect(j.choices).toHaveLength(1);
      expect(g.use()).toBe(false);
    }else expect(g.features.choice).toBe(o);
  });
  const samples=load('market') as {seed:number;level:number;cycle:number;offers:unknown}[];
  for(const {seed,level,cycle,offers} of samples)it('market '+seed+' / '+level+' / '+cycle,()=>{
    const actual=stock(base,fresh(),seed,level,cycle);
    expect(actual.every(o=>Number.isInteger(o.item.finish))).toBe(true);
    expect(actual.map(({item:{finish,...item},...offer})=>({...offer,item}))).toStrictEqual(offers);
  });
});

describe('Single expedition across portals',()=>{
  it('keeps decisions, pays each promise once and grants only the chosen route bonus',()=>{
    const j=fresh(),g=start(j);
    j.benefits.traveler=25;j.benefits.missing=25;j.benefits.delivery=26;j.benefits.route=20;
    g.cells=30;g.features.fragments=2;g.f.modifiers!.ranks={ritme:1};
    const h=refuge(g);
    expect(h.reward).toBe(76);
    expect(j.cells).toBe(106);
    expect(new Set(j.deliveries)).toEqual(new Set(['traveler','missing']));
    expect(()=>new Refuge(g)).toThrow();
    expect(h.leave(6)).toBe(false);
    expect(h.leave(1)).toBe(true);
    expect(h.leave(2)).toBe(false);
    expect(j.benefits).toEqual({});
    const next=start(j,1,42,'0');
    expect(next.cells).toBe(158);
    expect(next.arena.skills.modifiers.ritme).toBe(1);
    expect(next.features.fragments).toBe(2);
    expect(next.visited).toEqual([0,1]);
    const h2=refuge(next);
    expect(h2.reward).toBe(0);
    expect(h2.leave(3)).toBe(true);
    const ice=start(j,3,42,'0,1');
    ice.retry();
    expect(ice.arena.p.maxHp).toBe(108);
    expect(ice.cells).toBe(158);
    expect(start().cells).toBe(0);
  });

  it('charges and discounts actual purchases and forge operations only once',()=>{
    const g=start(),h=refuge(g),j=h.j;
    j.benefits.forge=25;j.benefits.trade=15;
    expect(h.buy(0,0)).toContain('prou');
    expect(h.forge(1)).toContain('prou');
    expect(h.price(0)).toBe(h.offers[0].price-15);
    expect(h.cost(1)).toBe(50);
    const before=h.gear[0],price=h.price(0);
    j.cells=1000;
    expect(h.buy(0,0)).toBe('');
    expect(h.buy(0,0)).not.toBe('');
    expect(h.swap(0,0)).toBe('');
    expect(h.gear[0]).toEqual(before);
    expect(h.forge(1)).toBe('');
    expect(j.benefits).toEqual({});
    expect(j.cells).toBe(950-price);
    expect(h.cost(1)).toBe(120);
    h.forge(1);h.forge(1);
    const item=h.gear[1];
    expect(item.q).toBe(3);
    expect(new Set(item.mods.map(m=>g.f.rules!.affixes[m][1])).size).toBe(3);
    expect(h.forge(1)).not.toBe('');
    expect(h.renew()).toBe('');expect(h.renew()).not.toBe('');
    h.leave(2);
    expect(h.buy(0,0)).not.toBe('');
    const next=start(j,2,42,'0');
    expect(next.f.modifiers?.gear).toEqual(h.gear);
    expect(next.arena.p.hp).toBe(106);
  });

  it('limits mutations and relics, keeps the first selection free and charges for a revision',()=>{
    const g=start(),h=refuge(g),j=h.j;
    expect(h.confirm(['flow'])).not.toBe('');
    expect(h.confirm(['wind','wind'])).not.toBe('');
    expect(h.confirm(['wind','guard','focus','duel'])).not.toBe('');
    expect(h.confirm(['duel'])).toBe('');
    expect(h.confirm(['wind'])).toContain('prou');
    j.cells=40;
    expect(h.confirm(['duel'])).toBe('');
    expect(j.cells).toBe(40);
    expect(h.confirm(['wind'])).toBe('');
    expect(j.cells).toBe(0);
    expect(j.relic('clock')).not.toBe('');
    for(const k of ['compass','seed','traveler'])j.owned.add(k);
    expect(j.relic('compass')).toBe('');expect(j.radius).toBe(18);
    expect(j.relic('traveler')).toBe('');expect(j.radius).toBe(21);
    expect(j.relic('seed')).not.toBe('');
    j.relic('traveler');j.relic('seed');
    h.leave(1);
    const next=start(j,1,42,'0');
    expect(next.f.modifiers?.relics).toEqual(['compass','seed']);
    expect(next.f.modifiers?.mutations).toEqual(['wind']);
    const bench=next.r.objects.find(o=>o.kind==='bench')!;
    next.setPosition([bench.x,bench.y]);next.use();next.use();
    expect(next.cells).toBe(42);
    const h2=refuge(next);
    expect(h2.confirm(['flow'])).toBe('');
    expect(h2.leave(4)).toBe(true);
    expect(start(j,4,42,'0,1').arena.skills.modifiers.flow).toBe(true);
  });

  it('unlocks Bastió and Flux across altars and fills a third quiet biome',()=>{
    const j=fresh();
    j.altars.add(1);j.altars.add(2);
    const pick=(id:number)=>start(j,id).features.objects.find(o=>o.choices)!.choices![1].id;
    expect(pick(0)).toBe('guarda');
    j.altars.add(0);j.altars.add(7);
    expect(pick(3)).toBe('flux');
    const quiet=fresh();
    expect(start(quiet,0,31749).r.events).toHaveLength(0);
    expect(start(quiet,1,31749).r.events).toHaveLength(0);
    expect(start(quiet,6,31749).r.events).toHaveLength(1);
  });
});
