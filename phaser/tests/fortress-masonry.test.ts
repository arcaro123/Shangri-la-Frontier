import {readFileSync} from 'node:fs';
import {expect,it} from 'vitest';
import type Phaser from 'phaser';
import {generateRegion} from '../src/world/generation';
import {compactLayout,TILE} from '../src/world/region';
import {alcoves} from '../src/rendering/landscape';
import {doorSettings} from '../src/rendering/living-scenery';
import {terrainBays,storyWallPlan,type WallBay} from '../src/rendering/terrain-backdrop';
import {collidesWithArchitecture} from '../src/rendering/story-scenery';
import {fortressElevation,openingBounds,paintFortressElevation,selectFortressElevations} from '../src/rendering/fortress-masonry';
const overlap=(a:{left:number;right:number;top:number;bottom:number},b:typeof a)=>
  a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top;
const rules=JSON.parse(readFileSync('public/fixture/world/rules.json','utf8'));

it('puts windows beside, never in front of, the walled-in grate and columns',()=>{
  const b:WallBay={left:10,right:17,top:4,base:9,seed:123};
  const a=fortressElevation(b);
  expect(a.openings.map(o=>o.kind)).toEqual(['sealed','window','window']);
  for(const [j,o] of a.openings.entries()){
    const mark=openingBounds(o,7);
    expect(mark.left).toBeGreaterThan(a.left);
    expect(mark.right).toBeLessThan(a.right);
    for(const z of a.openings.slice(j+1))expect(overlap(mark,openingBounds(z,7))).toBe(false);
    for(const x of a.pillars)expect(mark.left>=x+7||mark.right<=x-6).toBe(true);
  }
  const rectangles:number[][]=[],points:{x:number;y:number}[][]=[];
  const g={fillStyle:()=>g,fillRect:(...a:number[])=>{rectangles.push(a);return g},
    fillPoints:(p:{x:number;y:number}[])=>{points.push(p);return g}};
  paintFortressElevation(g as unknown as Phaser.GameObjects.Graphics,a);
  expect(rectangles.length).toBeGreaterThan(70);
  expect(rectangles.every(([x,y,w,h])=>x>=a.left&&x+w<=a.right&&y>=a.top&&y+h<=a.bottom)).toBe(true);
  expect(points.flat().every(p=>p.x>=a.left&&p.x<=a.right&&p.y>=a.top&&p.y<=a.bottom)).toBe(true);
});
it('fits spaced wall sets entirely inside both Fortress maps across three layouts without touching world geometry',()=>{
  const frame=JSON.parse(readFileSync('public/fixture/world/land-fortalesa.json','utf8')).frames;
  const getFrame=(_key:string,name:string)=>{const a=frame[name]?.frame;return a?{width:a.w,height:a.h}:undefined};
  for(const v of [1,2] as const)for(const seed of [344,31749,31750]){
    const r=generateRegion(rules,6,seed,undefined,compactLayout(v)),before=r.grid.slice();
    const doors=doorSettings(r),bays=terrainBays(r,doors);
    const authored=alcoves({textures:{getFrame}} as unknown as Phaser.Scene,r).map(p=>{
      const f=getFrame('',p.frame)!;return {left:p.x,right:p.x+f.width,top:p.y,bottom:p.y+f.height};
    });
    const selections=selectFortressElevations(bays,authored);
    expect(selections.size,`variant ${v} · ${seed}`).toBeGreaterThanOrEqual(2);
    expect([...selections.values()].some(p=>p.openings.length===3)).toBe(true);
    for(const a of selections.values()){
      expect(a.left).toBeGreaterThanOrEqual(a.bay.left*TILE);
      expect(a.right).toBeLessThanOrEqual(a.bay.right*TILE);
      expect(a.bottom).toBe(a.bay.base*TILE);
      expect(authored.some(p=>overlap(p,a))).toBe(false);
    }
    const decor=storyWallPlan(r,bays.filter(b=>!selections.has(b)),doors,[...authored,...selections.values()]);
    expect(decor.stories.every(p=>[...selections.values()].every(q=>!collidesWithArchitecture(p,q)))).toBe(true);
    expect(r.grid).toEqual(before);
  }
},16000);
