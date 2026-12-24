import {readFileSync} from 'node:fs';
import {expect,it} from 'vitest';
import type Phaser from 'phaser';
import {generateRegion} from '../src/world/generation';
import {compactLayout,TILE} from '../src/world/region';
import {decorInWall,placeBiomeDecor} from '../src/rendering/biome-decor';
import {InlaidScenery,inlaidBounds} from '../src/rendering/inlaid-scenery';
import {ceilingDetails} from '../src/rendering/ceiling-detail';
import {doorSettings} from '../src/rendering/living-scenery';
import {wallLightSources,terrainBays,storyWallPlan,type WallBay} from '../src/rendering/terrain-backdrop';
import {fortressElevation} from '../src/rendering/fortress-masonry';
const rules=JSON.parse(readFileSync('public/fixture/world/rules.json','utf8'));

it('retains the art families on every map, with both low natural details and wall inlays',()=>{
  for(let id=0;id<8;id++)for(const v of [1,2] as const){
    const r=generateRegion(rules,id,344,undefined,compactLayout(v)),before=r.grid.slice();
    const doors=doorSettings(r),small=placeBiomeDecor(r,doors,ceilingDetails(r,doors));
    const {stories}=storyWallPlan(r,terrainBays(r,doors),doors,[]);
    const big=new InlaidScenery(r,stories);
    expect(new Set(big.spots.map(p=>p.scene.name)).size).toBe(5);
    expect(new Set(small.filter(p=>decorInWall(r.theme,p)).map(p=>p.art.name)).size).toBeGreaterThanOrEqual(3);
    expect(new Set(small.filter(p=>p.side==='floor'&&!decorInWall(r.theme,p)).map(p=>p.art.name)).size).toBeGreaterThanOrEqual(2);
    expect(new Set(small.filter(p=>p.side==='roof').map(p=>p.art.name)).size).toBe(2);
    for(const p of big.spots){
      const k=inlaidBounds(p);
      expect(k.left).toBeGreaterThanOrEqual((p.tx-p.span)*TILE);
      expect(k.right).toBeLessThanOrEqual((p.tx+p.span+1)*TILE);
      expect(k.bottom).toBe(p.ty*TILE);
      expect(k.top).toBeGreaterThanOrEqual((p.ty-p.height)*TILE);
    }
    const p=big.spots[0],args:number[][]=[];
    const g={fillStyle:()=>g,lineStyle:()=>g,fillRect:(...a:number[])=>{args.push(a);return g},
      fillPoints:()=>g,strokePoints:()=>g};
    big.draw(g as unknown as Phaser.GameObjects.Graphics,p.x-300,p.y-150);
    expect(args.length).toBeGreaterThan(10);
    expect(r.grid).toEqual(before);
  }
},16000);

it('uses the real stained window positions and skips closed niches and blank walls',()=>{
  const b:WallBay={left:10,right:17,top:4,base:9,seed:123};
  const frame=fortressElevation(b);
  const mark=wallLightSources([b],new Map([[b,frame]]),new Set()).get(b);
  expect(mark).toEqual(frame.openings.filter(o=>o.kind==='window').map(o=>({x:o.x,y:o.y+22})));
  expect(mark?.every(l=>l.x!==frame.openings[0].x)).toBe(true);
  expect(wallLightSources([b],new Map([[b,frame]]),new Set([b])).has(b)).toBe(false);
});
