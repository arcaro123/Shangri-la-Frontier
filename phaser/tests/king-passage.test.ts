import {createAttack} from '../src/combat/attack';
import {collapseTimes,finalCollapseFrame} from '../src/rendering/final-collapse-timing';
import {readFileSync} from 'node:fs';
import {expect,it} from 'vitest';
import {prepareKingPassage,lastCaveExit,wallOpensAt} from '../src/world/king-passage';
import {fromQuery} from '../src/classes/loadout';
import {Expedition,worldFixture} from '../src/world/expedition';
import {generateRegion} from '../src/world/generation';
import {biomeLayout} from '../src/world/region';
import {Journey} from '../src/campaign/journey';
import {Legacy} from '../src/narrative/history';
import {nextAscent,ascentCheckpoint} from '../src/campaign/final-ascent';
import {restore,snapshot,check} from '../src/saves/snapshot';
import type {Input} from '../src/core/types';

const fixture=(id:string)=>JSON.parse(readFileSync('public/fixture/'+id+'.json','utf8'));
const rules=fixture('world/rules'),base=fixture('fixture'),book=fixture('home/home');
const q=new URLSearchParams('classe=tanc'),idle:Input={held:new Set(),pressed:new Set()};
function setup(seed:number,v:1|2){
  const original=generateRegion(rules,5,seed,undefined,biomeLayout(v));
  const region=prepareKingPassage(original);
  const j=new Journey(rules.campaign);j.home=new Legacy(book);j.home.intro=true;
  const g=new Expedition(worldFixture(fromQuery(base,q),region,q),region,'0,1,3,6',j,true);
  return {original,region,g,pass:region.kingPassage!,j};
}

for(const variant of [1,2] as const)for(const seed of [31749,31750,31751])it('has a right opening even on mirrored routes '+seed+'/'+variant,()=>{
  const {original,region,g,pass}=setup(seed,variant),king=region.objects[pass.boss];
  expect(region.objects).toHaveLength(original.objects.length);
  expect(region.objects.filter(o=>o.kind==='portal')).toEqual([expect.objectContaining({id:lastCaveExit,x:pass.exitX})]);
  expect(pass.x).toBe(king.right);
  expect(pass.exitX).toBeGreaterThan(king.x);
  expect(region.portal).toEqual([pass.exitX,pass.floor]);
  expect(g.arena.tiles.solid(pass.x+16,pass.floor-24)).toBe(true);
  expect(g.arena.tiles.solid(pass.exitX,pass.floor-24)).toBe(false);
  expect(g.arena.tiles.solid(pass.exitX,pass.floor+1)).toBe(true);
});

it('holds the arena through three separate attacks and then starts the cut without a portal',()=>{
  const {g,pass}=setup(31750,2);
  g.setPosition([pass.x-76,pass.floor]);
  for(const [i,o] of g.r.objects.entries())if(o.kind==='boss'&&i!==pass.boss)g.cleared.add(i);
  g.step(1/60,idle);
  expect(g.active?.id).toBe('KingBoss');
  const a=g.arena,e=a.director!.e,w=g.f.weapons.maca;
  const swing=(face:number)=>{
    const a=createAttack(w,0,face);a.t=w.startup+.02;return a;
  };
  const attack=(face=1)=>a.attack(swing(face),w.startup-.01);
  const wait=(n:number)=>{for(let i=0;i<n;i++)g.step(1/60,idle);};
  g.setPosition([pass.x-25,pass.floor]);
  attack();
  expect(g.wallHits).toBe(0);
  e.hit(1e8,1,0,[],a);
  g.step(1/60,idle);
  expect(g.kingCorpse).toEqual([e.cx,pass.floor]);
  expect(g.departure).toBe(false);
  wait(75);
  expect(g.wallHits).toBe(0);
  expect(g.kingWallClosed).toBe(true);
  attack(-1);
  expect(g.wallHits).toBe(0);
  const first=swing(1);
  a.attack(first,w.startup-.01);
  wait(25);
  a.attack(first,w.startup-.01); // the same real contact window cannot double count
  expect(g.wallHits).toBe(1);
  attack();wait(28);
  expect(g.wallHits).toBe(2);
  expect(g.kingWallClosed).toBe(true);
  attack();
  expect(g.wallHits).toBe(3);
  expect(g.kingWallClosed).toBe(true);
  wait(34);
  expect(g.wallFall).toBeGreaterThan(wallOpensAt);
  expect(a.tiles.solid(pass.x+16,pass.floor-24)).toBe(false);
  expect(g.departure).toBe(false);
  wait(36);
  expect(g.departure).toBe(true);
  expect(nextAscent(g)).toBe(0);
  expect(ascentCheckpoint(g,0,[208,768]).run?.kingCorpse).toBeUndefined();
  expect(ascentCheckpoint(g,0,[208,768]).run?.kingWall).toBeUndefined();
});

it('accepts a player projectile and saves an unfinished fracture',()=>{
  const {g,region,pass,j}=setup(31751,1);
  for(const [i,o] of region.objects.entries())if(o.kind==='boss')g.cleared.add(i);
  g.restoreKingPassage();
  const a=g.arena;
  g.setPosition([pass.x-60,pass.floor]);
  a.shot(pass.x-42,pass.floor-34,520,0,30,0,false);
  for(let i=0;i<18;i++)g.step(1/60,idle);
  expect(g.wallHits).toBe(1);
  const saved=snapshot(j,g);
  const reloaded=setup(31751,1).g;
  restore(reloaded,saved.run!);
  expect(reloaded.wallHits).toBe(1);
  expect(reloaded.kingWallClosed).toBe(true);
});

it('shows two seconds of suspense, makes cracks in the air, and only breaks after landing',()=>{
  const k=collapseTimes;
  expect(k.reach-k.stir).toBe(2000);
  expect(finalCollapseFrame(k.reach-1).reach).toBe(0);
  expect(finalCollapseFrame(k.fire).reach).toBe(1);
  expect(finalCollapseFrame(k.impact+130).y).toBeLessThan(0);
  expect(finalCollapseFrame(k.impact+130).fractures).toBeGreaterThan(0);
  expect(finalCollapseFrame(k.land).y).toBe(0);
  expect(finalCollapseFrame(k.land+50).open).toBe(0);
  expect(finalCollapseFrame(k.fail+180).open).toBeGreaterThan(.5);
  expect(finalCollapseFrame(k.end).y).toBeGreaterThan(170);
});

it('restores a defeated king on the same floor and an already open cave after reload',()=>{
  const {g,region,pass,j}=setup(31751,1);
  for(const [i,o] of region.objects.entries())if(o.kind==='boss')g.cleared.add(i);
  const corpse:[number,number]=[region.objects[pass.boss].x-112,pass.floor];
  g.kingCorpse=corpse;g.wallHits=3;
  const save=snapshot(j,g);
  check(save,{f:base,book,data:rules.campaign});
  const loaded=setup(31751,1).g;
  restore(loaded,save.run!);
  expect(loaded.kingWallClosed).toBe(false);
  expect(loaded.kingCorpse).toEqual(corpse);
  expect(loaded.arena.director?.e.dead).toBe(true);
  expect(loaded.departure).toBe(false);
});
