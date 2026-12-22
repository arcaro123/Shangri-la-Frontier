import {readFileSync} from 'node:fs';
import {expect,it} from 'vitest';
import {terrainBays} from '../src/rendering/terrain-backdrop';
import {generateRegion} from '../src/world/generation';
import {compactLayout,type Region} from '../src/world/region';

const rules=JSON.parse(readFileSync('public/fixture/world/rules.json','utf8'));
it('anchors deterministic backdrop bays to actual solid floors and open headroom on all 16 maps',()=>{
  let total=0;
  for(let id=0;id<8;id++)for(const variant of [1,2] as const){
    const r=generateRegion(rules,id,415,undefined,compactLayout(variant)),bays=terrainBays(r);
    expect(bays).toEqual(terrainBays(r));
    expect(bays.length).toBeGreaterThan(0);
    for(const {left,right,base,top} of bays){
      expect(r.grid[base].slice(left,right)).toMatch(/^#+$/);
      for(let y=top;y<base;y++)expect(r.grid[y].slice(left,right)).not.toContain('#');
      if(r.exterior)expect(right<=r.exterior[0]||left>=r.exterior[1]).toBe(true);
    }
    total+=bays.length;
  }
  expect(total).toBeGreaterThan(100);
});
it('leaves room for landmarks and does not place relief in undiscovered secret cavities',()=>{
  const base:Parameters<typeof terrainBays>[0]={
    w:8,h:6,theme:'coves',grid:['########','#......#','#......#','#......#','########','########'],
    secrets:[]
  };
  expect(terrainBays(base)).toHaveLength(1);
  const event:NonNullable<Region['events']>[number]={x:4*32,y:4*32,kind:'event',key:'library',effect:'library',name:'',prop:'library'};
  expect(terrainBays({...base,events:[event]})).toHaveLength(0);
  expect(terrainBays({...base,secrets:[{mouth:[2,3],bounds:[2,2,2,2]}]})).toHaveLength(0);
  expect(terrainBays({...base,gallery:{name:'',lo:2,hi:6,floor:4,landings:[]}})).toHaveLength(0);
});
