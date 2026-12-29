import {readFileSync} from 'node:fs';
import {expect,it} from 'vitest';
import {Journey} from '../src/campaign/journey';
import type {Fixture} from '../src/core/types';
import {Legacy,type Book} from '../src/narrative/history';
import {check,restore,snapshot} from '../src/saves/snapshot';
import {Expedition,worldFixture} from '../src/world/expedition';
import {generateRegion} from '../src/world/generation';
import type {Rules} from '../src/world/generation/room';
import {Pitfalls} from '../src/world/pitfalls';
import {TILE,compactLayout} from '../src/world/region';
import {inSecret} from '../src/world/secret-room';

const base:Fixture=JSON.parse(readFileSync('public/fixture/fixture.json','utf8'));
const rules:Rules=JSON.parse(readFileSync('public/fixture/world/rules.json','utf8'));
const book:Book=JSON.parse(readFileSync('public/fixture/home/home.json','utf8'));
function fresh(id=0,layout=compactLayout(1)){
  const j=new Journey(rules.campaign);
  j.home=new Legacy(book);
  const r=generateRegion(rules,id,31749,j,layout);
  return new Expedition(worldFixture(base,r,new URLSearchParams()),r,'',j,true);
}
function visitKey(g:Expedition){
  const k=g.r.exitKey!;
  g.setPosition([k.x,k.y]);
  expect(g.prompt).toContain('Agafa la clau del bioma');
  expect(g.use()).toBe(true);
}
function clearBosses(g:Expedition){
  g.r.objects.forEach((o,i)=>{if(o.kind==='boss')g.cleared.add(i)});
}

it('requires both objectives when the boss is defeated first',()=>{
  const g=fresh();
  clearBosses(g);
  g.setPosition(g.r.portal);
  expect(g.prompt).toContain('Falta la clau');
  expect(g.use()).toBe(false);
  expect(g.departure).toBe(false);
  visitKey(g);
  expect(g.r.objects.some((o,i)=>o.kind==='boss'&&!g.cleared.has(i))).toBe(false);
  expect(g.prompt).not.toContain('Agafa la clau');
  g.setPosition(g.r.portal);
  expect(g.use()).toBe(true);
  expect(g.departure).toBe(true);
});

it('requires every guardian in later biomes, but no additional key',()=>{
  const g=fresh(5);
  expect(g.r.exitKey).toBeUndefined();
  g.setPosition(g.r.portal);
  expect(g.prompt).toContain('guardians');
  expect(g.use()).toBe(false);
  const first=g.r.objects.findIndex(o=>o.kind==='boss');
  g.cleared.add(first);
  expect(g.unlocked).toBe(false);
  clearBosses(g);
  expect(g.use()).toBe(true);
});

it('retains the key across retry and save/restore but not across biomes',()=>{
  const g=fresh(),catalog={f:g.f,book,data:rules.campaign};
  visitKey(g);
  g.retry();
  expect(g.hasExitKey).toBe(true);
  const save=check(snapshot(g.journey!,g),catalog).run!;
  expect(save.exitKey).toBe(true);
  const next=fresh();
  restore(next,save);
  expect(next.hasExitKey).toBe(true);
  expect(next.unlocked).toBe(false);
  expect(fresh(1).hasExitKey).toBe(false);
  restore(next,{...save,exitKey:undefined});
  expect(next.hasExitKey).toBe(false);
});

it('ignores legacy fire vents and still loads spike and dart traps',()=>{
  const {r}=fresh();
  r.objects=[
    {kind:'trap',id:'fire',x:180,y:288},{kind:'trap',id:'retired',x:220,y:288},
    {kind:'trap',id:'spikes',x:280,y:288},{kind:'trap',id:'dart',x:320,y:288}
  ];
  expect(new Pitfalls(r).traps.map(t=>t.kind)).toEqual(['spikes','dart']);
});

it('places the key on a reachable floor exclusively in the first biome',()=>{
  for(const seed of [0,31749,31750,31751,0xffffffff])for(let n=0;n<8;n++)for(const type of [compactLayout(1),compactLayout(2),'classic'] as const){
    const r=generateRegion(rules,n,seed,undefined,type),k=r.exitKey!;
    if(n!==0){expect(k).toBeUndefined();continue}
    expect(k).toBeDefined();
    const [tx,ty]=r.points[k.node],col=Math.floor(k.x/TILE);
    expect(r.main).toContain(k.node);
    expect(k.y).toBe(ty*TILE);
    expect(Math.abs(col-tx)).toBeLessThanOrEqual(5);
    for(let i=Math.min(tx,col);i<=Math.max(tx,col);i++){
      expect(r.grid[ty][i]).toBe('#');
      expect(r.grid[ty-1][i]).toBe('.');
      expect(r.grid[ty-2][i]).toBe('.');
    }
    expect(r.secrets.some(s=>inSecret(s,col,ty-1))).toBe(false);
    expect(r.objects.some(o=>o.kind==='trap'&&o.id==='fire')).toBe(false);
  }
},20000);

it('introduces the key in sight from the entrance of either first-level map',()=>{
  for(const seed of [0,1,31749,31750,31751,0xffffffff])for(const layout of [compactLayout(1),compactLayout(2),'classic'] as const){
    const r=generateRegion(rules,0,seed,undefined,layout),k=r.exitKey!;
    expect(k.node).toBe(r.main[0]);
    expect(k.y).toBe(r.start[1]);
    expect(Math.abs(k.x-r.start[0])).toBeLessThanOrEqual(4*TILE);
  }
});
