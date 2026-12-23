import {readFileSync} from 'node:fs';
import {expect,it} from 'vitest';
import {doorSettings,sceneryResponse} from '../src/rendering/living-scenery';
import {terrainBays} from '../src/rendering/terrain-backdrop';
import {generateRegion} from '../src/world/generation';
import {compactLayout,TILE} from '../src/world/region';

const rules=JSON.parse(readFileSync('public/fixture/world/rules.json','utf8'));
it('fits every gate and the surrounding decoration to the existing geometry without touching it',()=>{
  let outside=0;
  for(let i=0;i<8;i++)for(const v of [1,2] as const){
    const r=generateRegion(rules,i,344,undefined,compactLayout(v)),grid=r.grid.slice();
    const settings=doorSettings(r);
    expect(settings.some(d=>d.x===r.portal[0]&&d.y===r.portal[1])).toBe(true);
    for(const d of settings){
      expect(d.x-d.left).toBeGreaterThanOrEqual(42);
      expect(d.right-d.x).toBeLessThanOrEqual(85);
      expect(d.y-d.top).toBeGreaterThanOrEqual(125);
      if(d.theme==='exterior')outside++;
    }
    const bays=terrainBays(r,settings);
    expect(bays.every(b=>settings.every(d=>b.left*TILE>=d.right+18||b.right*TILE<=d.left-18||
      Math.abs(b.base*TILE-d.y)>=48))).toBe(true);
    expect(r.grid).toEqual(grid);
  }
  expect(outside).toBeGreaterThan(0);
});
it('decorative response falls away outside the local pass-by zone',()=>{
  expect(sceneryResponse(0,0,0,0)).toBe(1);
  expect(sceneryResponse(-58,0,0,0)).toBeCloseTo(.5);
  expect(sceneryResponse(0,38,0,0)).toBeCloseTo(.5);
  expect(sceneryResponse(20,88,0,0)).toBe(0);
});
