import {readFileSync} from 'node:fs';
import {expect,it} from 'vitest';
import {generateRegion} from '../src/world/generation';
import type {Rules} from '../src/world/generation/room';
import {campaignVariant,compactLayout,regionChoice,seeds,travelURL} from '../src/world/region';

const r:Rules=JSON.parse(readFileSync('public/fixture/world/rules.json','utf8'));

it('reconstructs both selected layouts for each biome from their shareable URL',()=>{
  const base='file:///vortex/VORTEX.html?sala=1&tracat=2';
  for(let id=0;id<8;id++)for(const type of [1,2] as const){
    const href=travelURL(base,id,31749,[],type);
    const q=regionChoice(new URL(href).searchParams)!;
    expect(q).toEqual({id,seed:31749,variant:type});
    expect(compactLayout(q.variant)).toBe(type===1?'compact-flat':'compact-flat-alt');
  }
  expect(new URL(travelURL(base)).searchParams.has('tracat')).toBe(false);
  for(let id=0;id<8;id++)expect(campaignVariant(31749,id)).not.toBe(campaignVariant(31750,id));
});

it('builds sixteen unique branched maps; each second map keeps its biome mechanics',()=>{
  const shapes=new Set<string>();
  for(let id=0;id<8;id++){
    const a=generateRegion(r,id,seeds[0],undefined,'compact-flat');
    const b=generateRegion(r,id,seeds[0],undefined,'compact-flat-alt');
    // Compare the authored chamber/edge structure, not merely seed,
    // rendering or a mirror of the same horizontal branch count.
    expect(b.main).not.toEqual(a.main);
    expect(b.grid).not.toEqual(a.grid);
    expect(b.next).toEqual(a.next);
    expect(b.theme).toBe(a.theme);
    expect(b.objects.filter(o=>o.kind==='boss').map(o=>o.id).sort()).toEqual(a.objects.filter(o=>o.kind==='boss').map(o=>o.id).sort());
    expect(b.objects.filter(o=>o.kind==='ambush').length).toBe(1);
    expect(b.objects.filter(o=>o.kind==='bench').length).toBe(2);
    expect(b.branches?.length).toBeGreaterThanOrEqual(2);
    expect(b.secrets).toHaveLength(1);
    expect(b.lifts).toHaveLength(0);
    expect(b.climbs?.filter(c=>c.bend).length).toBeGreaterThanOrEqual(2);
    for(const world of [a,b])shapes.add(world.main.join(' ')+' | '+world.edges.map(e=>e.join(' ')).sort().join(','));
  }
  expect(shapes.size).toBe(16);
});

it('generates the alternate maps at seed extremes and across repeated expeditions',()=>{
  for(const seed of [0,42,4294967295,...Array.from({length:24},(_,i)=>Math.imul(i+1,2654435761)>>>0)])for(let id=0;id<8;id++){
    const world=generateRegion(r,id,seed,undefined,'compact-flat-alt');
    expect(world.branches!.length,seed+' / '+id).toBeGreaterThanOrEqual(1);
    expect(world.portal.every(Number.isFinite)).toBe(true);
    expect(world.climbs?.filter(c=>c.bend).length).toBeGreaterThanOrEqual(2);
  }
},30000);
