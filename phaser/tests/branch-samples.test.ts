import {readFileSync} from 'node:fs';
import {expect,it} from 'vitest';
import {generateRegion} from '../src/world/generation';
it('finds room for real alternate routes across a larger seed sample',()=>{
  const rules=JSON.parse(readFileSync('public/fixture/world/rules.json','utf8'));
  let sparse=0;
  for(let i=0;i<24;i++)for(let id=0;id<8;id++){
    const seed=(Math.imul(i+1,2654435761)>>>0),r=generateRegion(rules,id,seed,undefined,'branched');
    expect(r.branches!.length,`${seed} / ${id}`).toBeGreaterThanOrEqual(1);
    if(r.branches!.length<2)sparse++;
  }
  expect(sparse).toBeLessThanOrEqual(8);
},30000);

it('keeps new lateral routes non-linear and free of obligatory shafts across seeds',()=>{
  const rules=JSON.parse(readFileSync('public/fixture/world/rules.json','utf8'));
  for(let i=0;i<24;i++)for(let id=0;id<8;id++){
    const seed=(Math.imul(i+1,2654435761)>>>0),r=generateRegion(rules,id,seed,undefined,'lateral');
    const floors=r.main.map(key=>r.points[key][1]);
    expect(Math.max(...floors)-Math.min(...floors)).toBeLessThanOrEqual(3);
    expect(r.lifts).toHaveLength(0);
    expect(r.branches!.length,seed+' / '+id).toBeGreaterThanOrEqual(1);
    const balconies=r.objects.filter(o=>o.kind==='chest'&&o.reward?.kind==='cells'&&o.reward.n===32+5*id).length;
    expect(r.branches!.length+balconies,seed+' / '+id).toBeGreaterThanOrEqual(2);
  }
},30000);

it('retains alternate routes after reducing floor separation on a wider seed sample',()=>{
  const rules=JSON.parse(readFileSync('public/fixture/world/rules.json','utf8'));
  let single=0;
  for(let i=0;i<24;i++)for(let id=0;id<8;id++){
    const seed=(Math.imul(i+1,2654435761)>>>0),r=generateRegion(rules,id,seed,undefined,'graded');
    expect(r.branches!.length,seed+' / '+id).toBeGreaterThanOrEqual(1);
    expect(r.lifts).toHaveLength(0);
    if(r.branches!.length===1)single++;
  }
  expect(single).toBeLessThanOrEqual(8);
},30000);

it('keeps alternate routes in the compact layout across a larger seed sample',()=>{
  const rules=JSON.parse(readFileSync('public/fixture/world/rules.json','utf8'));
  let single=0;
  for(let i=0;i<24;i++)for(let id=0;id<8;id++){
    const seed=(Math.imul(i+1,2654435761)>>>0),r=generateRegion(rules,id,seed,undefined,'compact');
    expect(r.branches!.length,seed+' / '+id).toBeGreaterThanOrEqual(1);
    expect(r.lifts).toHaveLength(0);
    if(r.branches!.length===1)single++;
  }
  expect(single).toBeLessThanOrEqual(12);
},30000);
