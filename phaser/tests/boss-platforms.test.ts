import {readFileSync} from 'node:fs';
import {expect,it} from 'vitest';
import {largeGuardian,bossDecks} from '../src/bosses/platforms';
import type {Action,Fixture,Input} from '../src/core/types';
import {Tiles} from '../src/physics/tiles';
import {Expedition,worldFixture} from '../src/world/expedition';
import {generateRegion} from '../src/world/generation';
import type {Rules} from '../src/world/generation/room';
import {biomeLayout} from '../src/world/region';

const base:Fixture=JSON.parse(readFileSync('public/fixture/fixture.json','utf8'));
const rules:Rules=JSON.parse(readFileSync('public/fixture/world/rules.json','utf8'));
const idle:Input={held:new Set(),pressed:new Set()};
function map(n:number,variant:1|2=1){return generateRegion(rules,n,31749,undefined,biomeLayout(variant))}
function arena(n:number,guardian=0,variant:1|2=1){
  const r=map(n,variant);
  const a=new Expedition({...worldFixture(base,r,new URLSearchParams()),actors:[]},r,'',undefined,true);
  const i=r.objects.map((o,i)=>[o,i] as const).filter(([o])=>o.kind==='boss')[guardian][1],boss=r.objects[i];
  a.setPosition([boss.x-72,boss.y]);a.step(1/60,idle);
  expect(a.encounter).toBe(i);
  return a;
}
it('has ground-anchored, separated platforms with room to stand in each current boss chamber',()=>{
  let found=0;
  for(let n=0;n<8;n++)for(const v of [1,2] as const){
    const r=map(n,v),tiles=new Tiles(r.grid,32);
    for(const o of r.objects.filter(o=>o.kind==='boss')){
      const decks=bossDecks(tiles,o.left!,o.right!,o.y);
      expect(decks,([o.id,v].join('/'))).toHaveLength(2);
      for(const d of decks){
        expect(o.y-d.y).toBeGreaterThanOrEqual(48);
        expect(d.left).toBeGreaterThan(o.left!+15);
        expect(tiles.solid(d.left+15,d.foundation[0]+1)).toBe(true);
        expect(tiles.solid(d.right-15,d.foundation[1]+1)).toBe(true);
      }
      expect(decks[1].left-decks[0].right).toBeGreaterThan(38);
      found++;
    }
  }
  expect(found).toBe(18);
},20000);
it('makes the four smaller bosses physically larger without changing the ordinary enemy template',()=>{
  const sizes=[['SpiderQueen',90],['ArchMage',122],['GhostBoss',106],['BlackKnight',116]] as const;
  for(const [id,h] of sizes){
    const old=base.bosses![id],big=largeGuardian(old,id);
    expect(big.h).toBe(h);expect(big.w).toBeGreaterThan(old.w);
    expect(big.artHeight).toBe(h);expect(big.hp).toBe(old.hp);
    expect(big.dmg).toBe(old.dmg);expect(big.y).toBe(old.y);
  }
  expect(largeGuardian(base.bosses!.DragonBoss,'DragonBoss')).toBe(base.bosses!.DragonBoss);
});
it('aims a bespoke telegraphed attack at one occupied board per guardian encounter',()=>{
  const names=new Set<string>(),fx=new Set<string>();
  for(let n=0;n<8;n++)for(const v of n===5?[0,1]:[0]){
    const x=arena(n,v),a=x.arena,ctrl=a.director??a.ogre;
    const decks=a.bossPlatforms!,d=decks.decks[0],p=a.p;
    x.setPosition([(d.left+d.right)/2,d.y]);p.hp=1000;p.invuln=600;
    for(let i=0;i<420&&!decks.strike;i++)x.step(1/60,idle);
    expect(decks.strike?.phase,ctrl.e.spec.name).toBe('tell');
    expect(decks.strike?.deck).toBe(d);
    expect(d.brokenAt).toBeUndefined();
    expect(p.y+p.h).toBeCloseTo(d.y);
    names.add(decks.profile.name);fx.add(decks.profile.fx);
    const hold=new Set<Action>(['down']);
    for(let i=0;i<120&&d.brokenAt===undefined;i++)x.step(1/60,{held:hold,pressed:new Set()});
    expect(d.brokenAt).toBeTypeOf('number');
    expect(decks.live).toHaveLength(1);
    expect(p.y+p.h).toBeGreaterThan(d.y+25);
    expect(p.y+p.h).toBeCloseTo(x.active!.y);
  }
  expect(names.size).toBe(9);expect(fx.size).toBe(9);
},30000);
it('lands on a platform after a jump, then loses support on the strike; no script starts on ground',()=>{
  const x=arena(0),a=x.arena,m=a.bossPlatforms!,d=m.decks[0],p=a.p,c=(d.left+d.right)/2;
  x.setPosition([c,x.active!.y]);
  p.hp=1000;p.invuln=600;
  for(let i=0;i<92;i++)x.step(1/60,idle);
  expect(m.strike).toBeUndefined();
  expect(p.y+p.h).toBeCloseTo(x.active!.y);
  const jump=new Set<Action>(['jump']);
  x.step(1/60,{held:jump,pressed:jump});
  for(let i=0;i<120&&!m.strike;i++)x.step(1/60,{held:jump,pressed:new Set()});
  expect(p.y+p.h).toBeCloseTo(d.y);
  expect(m.strike?.deck).toBe(d);
  p.invuln=0;
  const before=p.hp;
  for(let i=0;i<130&&d.brokenAt===undefined;i++)x.step(1/60,idle);
  expect(d.brokenAt).toBeTypeOf('number');
  expect(p.hp).toBeLessThan(before);
  for(let i=0;i<36;i++)x.step(1/60,idle);
  expect(p.y+p.h).toBeGreaterThan(d.y+10);
},15000);
