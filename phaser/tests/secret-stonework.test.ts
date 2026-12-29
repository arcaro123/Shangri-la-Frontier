import {readFileSync} from 'node:fs';
import {expect,it} from 'vitest';
import {clueStonework,secretDressing,secretFooting,visibleStone} from '../src/rendering/secret-stonework';
import {generateRegion} from '../src/world/generation';
import {biomeLayout,compactLayout,type Region} from '../src/world/region';

import {inSecret} from '../src/world/secret-room';
import {secretMaterials} from '../src/rendering/secret-room-art';
const rules=JSON.parse(readFileSync('public/fixture/world/rules.json','utf8'));
const terrain=(steps:number[])=>({grid:Array.from({length:10},(_,i)=>steps.map(y=>i===0||i>=y?'#':'.').join(''))});
const base=(r:Pick<Region,'grid'>,x:number,y:number,half:number)=>{
  for(let col=Math.floor((x-half)/32);col<=Math.floor((x+half-.001)/32);col++){
    expect(r.grid[y/32][col]).toBe('#');
    expect(r.grid[y/32-1][col]).toBe('.');
  }
};

it('anchors each side of an arch independently on a descending step or its mirror',()=>{
  for(const steps of [[5,5,5,6,6],[6,6,5,5,5]]){
    const r=terrain(steps);
    const art=clueStonework(r,80,160)!;
    expect(art).toBeDefined();
    for(const foot of [art.left,art.center,art.right])base(r,foot.x,foot.y,foot.half);
    expect([art.left.y,art.right.y]).toEqual(steps[0]===5?[160,192]:[192,160]);
    // A wide, fixed plane stretching over the same step has no footing.
    expect(secretFooting(r,80,160,52)).toBeUndefined();
  }
});

it('clips a large relief to the air in each column instead of painting through a roof or wall',()=>{
  const r={grid:['##','#.','.#','##']};
  expect(visibleStone(r,10,20,50,80)).toEqual([
    {x:32,y:32,w:28,h:32},{x:10,y:64,w:22,h:32}
  ]);
});

it('never floats the clue or the individual reliefs across 112 secret layouts',()=>{
  let split=0,compact=0;
  for(const seed of [0,42,415,31749,31750,31751,4294967295])for(let bio=0;bio<8;bio++)for(const type of [1,2] as const){
    const r=generateRegion(rules,bio,seed,undefined,compactLayout(type));
    const clue=r.objects.find(o=>o.id==='clue')!;
    const label=seed+' / '+bio+' / '+type;
    expect(clue,label).toBeTruthy();
    const art=clueStonework(r,clue.x,clue.y);
    if(art){
      for(const foot of [art.left,art.right])base(r,foot.x,foot.y,foot.half);
      if(art.left.y!==art.right.y)split++;
    }else compact++;
    for(const o of r.objects.filter(o=>o.kind==='lore')){
      const foot=secretFooting(r,o.x,o.y);
      expect(foot?.y,label+' / '+o.id).toBe(o.y);
      base(r,foot!.x,foot!.y,foot!.half);
    }
  }
  expect(split).toBeGreaterThan(80);
  expect(compact).toBeLessThan(32);
},20000);


it('grounds eight visually distinct sets of decoration within revealed secrets, away from interaction footprints',()=>{
  let populated=0;
  expect(new Set(secretMaterials.map(v=>v.stone)).size).toBe(8);
  expect(new Set(secretMaterials.map(v=>v.mark)).size).toBe(8);
  for(const seed of [0,415,31749,4294967295])for(let bio=0;bio<8;bio++)for(const type of [1,2] as const){
    const r=generateRegion(rules,bio,seed,undefined,biomeLayout(type));
    const s=r.secrets[0],parts=secretDressing(r,0);
    if(parts.length)populated++;
    expect(parts.length).toBeLessThanOrEqual(3);
    for(const [i,p] of parts.entries()){
      base(r,p.x,p.y,p.half);
      expect(inSecret(s,p.x/32,p.y/32-.5)).toBe(true);
      expect(Math.abs(Math.floor(p.x/32)-s.mouth[0])).toBeGreaterThanOrEqual(4);
      expect(p.y-p.roof).toBeGreaterThanOrEqual(64);
      expect(!r.objects.some(o=>Math.abs(o.x-p.x)<(o.id==='clue'?67:47)&&Math.abs(o.y-p.y)<60)).toBe(true);
      expect(parts.slice(i+1).every(q=>Math.abs(q.x-p.x)>=106||Math.abs(q.y-p.y)>=68)).toBe(true);
    }
  }
  expect(populated).toBeGreaterThan(54);
},20000);
