import {readFileSync} from 'node:fs';
import {expect,it} from 'vitest';
import type Phaser from 'phaser';
import {biomeVistas,paintVista,spaceVista,vistaDetailSlots,vistaFoundation,type Vista} from '../src/rendering/biome-vistas';
import {architecturalFootprints,storyWallPlan,terrainBays,type WallBay} from '../src/rendering/terrain-backdrop';
import {ScenerySpacing,sceneryOverlaps,sceneryBox,fieldReservations,siteScenery} from '../src/rendering/scenery-spacing';
import {planGallery,platformPostFloor} from '../src/rendering/landscape';
import {generateRegion} from '../src/world/generation';
import {biomeLayout,TILE} from '../src/world/region';

const rules=JSON.parse(readFileSync('public/fixture/world/rules.json','utf8'));

it('does not draw the visible mining frame around a relic or above a step',()=>{
  const v:Vista={kind:1,x:192,y:192,w:360,h:155,motif:12};
  const slots=vistaDetailSlots(v);
  const left=slots[0].box,mid=slots[1].box,right=slots[2].box;
  const grid=['############',...Array.from({length:5},()=>'.'.repeat(12)),'#######.####','############'];
  const relic={...left,top:left.top+10,bottom:v.y};
  const spacing=new ScenerySpacing([relic]);
  expect(vistaFoundation(grid,left)).toBe(true);
  expect(vistaFoundation(grid,mid)).toBe(false); // Missing bedrock halfway through the frame.
  expect(vistaFoundation(grid,right)).toBe(true);
  spaceVista(v,spacing,[relic],grid);
  expect(v.visibleDetails).toEqual(new Set(['timber-east']));
  const painted:{x:number;y:number;w:number;h:number}[]=[];
  const gfx={fillStyle:()=>gfx,fillPoints:()=>gfx,fillRect:(x:number,y:number,w:number,h:number)=>{
    painted.push({x,y,w,h});return gfx;
  }};
  paintVista(gfx as unknown as Phaser.GameObjects.Graphics,v);
  const feet=painted.filter(o=>o.y+o.h===v.y);
  expect(feet.length).toBeGreaterThanOrEqual(2);
  expect(feet.every(f=>f.x>=right.left&&f.x+f.w<=right.right)).toBe(true);
  expect(feet.every(f=>f.x>left.right)).toBe(true);
});

it('treats a backdrop frame as a whole; never reserves just its two sides',()=>{
  const mine:WallBay={left:2,right:8,base:8,top:2,seed:4};
  const [whole]=architecturalFootprints('mines',[mine]);
  const shelf=sceneryBox(5*TILE,8*TILE,35,92);
  expect(whole.bottom).toBe(mine.base*TILE);
  expect(sceneryOverlaps(shelf,whole,0)).toBe(true);
  const r=generateRegion(rules,1,415,undefined,biomeLayout(1));
  const plan=storyWallPlan(r,[mine],[],[shelf]);
  expect(plan.neutral.has(mine)).toBe(true);
});

it('reserves the active hazard area rather than just its base',()=>{
  const danger=siteScenery({x:200,y:300,mechanic:'vent'});
  const boon=siteScenery({x:200,y:300,mechanic:'restorative'});
  const art=sceneryBox(255,270,18,40);
  expect(new ScenerySpacing([danger]).clear(art,0)).toBe(false);
  expect(new ScenerySpacing([boon]).clear(art,0)).toBe(true);
});

it('grounds or omits standalone posts and never crosses a lower platform',()=>{
  expect(platformPostFloor(['#','=','.','.','#'],0,1)).toBe(4);
  expect(platformPostFloor(['#','=','.','=','#'],0,1)).toBeUndefined();
  expect(platformPostFloor(['#','=','.','.','S','#'],0,1)).toBeUndefined();
});

it('keeps new architectures on solid ground with spare space across the sixteen themed layouts',()=>{
  const totals=new Map<number,number>();let galleries=0;
  for(const seed of [415,31749,31750])for(let id=0;id<8;id++)for(const type of [1,2] as const){
    const r=generateRegion(rules,id,seed,undefined,biomeLayout(type)),before=r.grid.slice();
    const spacing=new ScenerySpacing(fieldReservations(r));
    for(const v of biomeVistas(r)){
      spaceVista(v,spacing,[],r.grid);
      if(![1,5,7].includes(id))continue;
      const chosen=vistaDetailSlots(v).filter(d=>v.visibleDetails?.has(d.key));
      if(id===1)expect(chosen.length).toBeLessThanOrEqual(2);
      for(const d of chosen){
        expect(vistaFoundation(r.grid,d.box)).toBe(true);
        expect(d.box.bottom).toBe(v.y);
      }
      totals.set(id,(totals.get(id)??0)+chosen.length);
    }
    const parts=planGallery(r,f=>f==='gallery'?{width:304,height:176}:f.startsWith('gallery-arch')?{width:128,height:192}:{width:48,height:64});
    if(parts.length)galleries++;
    const boxes=parts.map(p=>{
      const w=p.frame==='gallery'?304:p.frame.startsWith('gallery-arch')?128:48;
      const bottom=r.gallery!.floor*TILE;
      expect(vistaFoundation(r.grid,{left:p.x,right:p.x+w,top:p.y,bottom})).toBe(true);
      return {left:p.x,right:p.x+w,top:p.y,bottom};
    });
    for(const [i,p] of boxes.entries())expect(boxes.slice(i+1).every(q=>!sceneryOverlaps(p,q,0))).toBe(true);
    for(const {left,right,base,top} of terrainBays(r)){
      expect(r.grid[base].slice(left,right)).toMatch(/^#+$/);
      for(let y=top;y<base;y++)expect(r.grid[y].slice(left,right)).toMatch(/^\.+$/);
    }
    expect(r.grid).toEqual(before);
  }
  expect(totals.get(1)).toBeGreaterThan(5);
  expect(totals.get(5)).toBeGreaterThan(5);
  expect(totals.get(7)).toBeGreaterThan(5);
  expect(galleries).toBeGreaterThan(10);
},18000);
