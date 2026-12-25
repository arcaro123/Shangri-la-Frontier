import {readFileSync} from 'node:fs';
import {expect,it} from 'vitest';
import type Phaser from 'phaser';
import {generateRegion} from '../src/world/generation';
import {biomeLayout} from '../src/world/region';
import {hazardPlan} from '../src/world/biome-hazards';
import {alcoves,scenery} from '../src/rendering/landscape';
import {TerrainBackdrop} from '../src/rendering/terrain-backdrop';
import {fieldReservations,hazardScenery,sceneryBox,sceneryOverlaps,ScenerySpacing,SCENERY_GAP,SMALL_GAP,VIEW_BUDGET} from '../src/rendering/scenery-spacing';
import {biomeVistas,spaceVista} from '../src/rendering/biome-vistas';
const rules=JSON.parse(readFileSync('public/fixture/world/rules.json','utf8'));
const themes=['coves','mines','panta','gel','cristall','tron','fortalesa','cripta','exterior'];
const atlases=Object.fromEntries(themes.map(t=>[t,JSON.parse(readFileSync('public/fixture/world/land-'+t+'.json','utf8')).frames]));
const getFrame=(atlas:string,name:string)=>{
  const f=atlases[atlas.slice(5)]?.[name]?.frame;
  return f?{width:f.w,height:f.h}:undefined;
};
const g={setDepth:()=>g};
const scene={textures:{getFrame},add:{graphics:()=>g}} as unknown as Phaser.Scene;

it('leaves 16px around distinct big features and considers the full swing',()=>{
  const walls=new ScenerySpacing([{left:80,right:220,top:0,bottom:175}]);
  expect(walls.try(sceneryBox(237,150,3,14))).toBe(false);
  expect(walls.try(sceneryBox(239,150,3,14))).toBe(true);
  const r=generateRegion(rules,6,31749,undefined,biomeLayout(1));
  const stone=hazardPlan(r).find(h=>h.kind==='boulder')!,weight=hazardPlan(r).find(h=>h.kind==='pendulum')!;
  expect(stone).toBeDefined();expect(weight).toBeDefined();
  const boxes=new ScenerySpacing([...hazardScenery(stone),...hazardScenery(weight)]);
  expect(boxes.try(sceneryBox(stone.x+10,stone.y,52,140))).toBe(false);
  expect(boxes.try(sceneryBox(weight.x+26,weight.y-50,11,45))).toBe(false);
});

it('relocates or omits optional decorations without touching the 16 maps or traps',()=>{
  for(let id=0;id<8;id++)for(const v of [1,2] as const){
    const r=generateRegion(rules,id,31749,undefined,biomeLayout(v));
    const grid=r.grid.slice(),hazards=hazardPlan(r),hard=fieldReservations(r,hazards),space=new ScenerySpacing(hard);
    const props=alcoves(scene,r,space);
    const frames=props.map(p=>{const f=getFrame('land-'+p.theme,p.frame)!;return {left:p.x,right:p.x+f.width,top:p.y,bottom:p.y+f.height}});
    expect(props.length).toBeGreaterThan(0);
    for(const f of frames)expect(hard.every(b=>!sceneryOverlaps(f,b,SCENERY_GAP))).toBe(true);
    new TerrainBackdrop(scene,r,frames,space);
    const before=props.length;
    scenery(scene,r,props,space);
    for(const p of props.slice(before).filter(o=>o.frame.startsWith('prop-')||o.lamp!==undefined)){
      const f=getFrame('land-'+p.theme,p.frame)!;
      expect(hard.every(o=>!sceneryOverlaps(o,{left:p.x,right:p.x+f.width,top:p.y,bottom:p.y+f.height},p.lamp===undefined?SMALL_GAP:0))).toBe(true);
    }
    expect(props.some(p=>p.lamp!==undefined)).toBe(true);
    // Dressing is present throughout the level, not just at the beginning,
    // and no layer can spend a second budget on top of the others.
    const filled=new Set(space.accents.map(({box})=>Math.floor((box.left+box.right)/2/(r.w*32)*5)));
    expect(filled.size,`biome ${id} map ${v}`).toBeGreaterThanOrEqual(4);
    expect(space.accents.length).toBeGreaterThan(20);
    expect(Math.max(...space.accents.map(({box})=>space.density(box)))).toBeLessThanOrEqual(VIEW_BUDGET+1e-8);
    expect(r.grid).toEqual(grid);
    expect(hazardPlan(r)).toEqual(hazards);
  }
},16000);

it('suppresses fortress windows and cloth that would sit behind a mural',()=>{
  const r=generateRegion(rules,6,31749,undefined,biomeLayout(1));
  const v=biomeVistas(r)[0];
  const clean={...v};spaceVista(clean,new ScenerySpacing());
  const blocked={...v};spaceVista(blocked,new ScenerySpacing([sceneryBox(v.x,v.y,v.w,v.h)]));
  expect(clean.visibleDetails!.size).toBeGreaterThan(0);
  expect(blocked.visibleDetails!.size).toBe(0);
});

it('uses one continuous bond and lets a relief replace its arch without removing the piers',async()=>{
  const {mortarAt,mountRelic}=await import('../src/rendering/wall-surface');
  expect(mortarAt(25,7)).toBe('bed');
  expect(mortarAt(26,11)).toBe('joint');
  expect(mortarAt(13,23)).toBe('joint');
  expect(mortarAt(32,31)).toBe('bed');
  const w=30,h=30,pixels=new Uint8ClampedArray(w*h*4);
  const at=(x:number,y:number)=>(y*w+x)*4;
  for(let y=2;y<h-2;y++)for(let x=2;x<w-2;x++)pixels.set([170,22,195,255],at(x,y));
  mountRelic(pixels,w,h,'fortalesa',73,5);
  expect([...pixels.slice(at(15,15),at(15,15)+4)]).toEqual([170,22,195,255]);
  expect(pixels[at(2,15)+3]).toBeLessThan(150);
  expect(pixels[at(7,15)]).toBeLessThan(120);
  expect(pixels[at(1,15)+3]).toBe(0);
  const r=generateRegion(rules,6,31749,undefined,biomeLayout(1));
  const v=biomeVistas(r)[0],r1=sceneryBox(v.x,v.y-15,12,95);
  spaceVista(v,new ScenerySpacing([r1]),[r1]);
  expect([...v.reliefBays!]).toEqual([1]);
  expect(v.visibleDetails!.has('window-1')).toBe(false);
  expect(v.ceiling?.length).toBe(4);
});


it('gives adjacent layers one budget even when they straddle a viewport seam',()=>{
  const s=new ScenerySpacing();
  expect(s.addAccent(sceneryBox(440,160,20,20),4)).toBe(true);
  expect(s.addAccent(sceneryBox(558,160,20,20),3)).toBe(true);
  expect(s.addAccent(sceneryBox(720,160,20,20),2)).toBe(true);
  expect(s.addAccent(sceneryBox(790,220,10,20),2)).toBe(false);
  expect(s.addAccent(sceneryBox(1240,160,20,20),2)).toBe(true);
  // A rejected accent never claims the space.
  expect(s.clear(sceneryBox(790,220,10,20))).toBe(true);
});

it('keeps quiet routes dressed across different expedition seeds',()=>{
  for(const seed of [17,91403])for(let id=0;id<8;id++)for(const v of [1,2] as const){
    const r=generateRegion(rules,id,seed,undefined,biomeLayout(v));
    const space=new ScenerySpacing(fieldReservations(r,hazardPlan(r)));
    const parts=alcoves(scene,r,space);
    const frames=parts.map(p=>{const f=getFrame('land-'+p.theme,p.frame)!;return {left:p.x,right:p.x+f.width,top:p.y,bottom:p.y+f.height}});
    new TerrainBackdrop(scene,r,frames,space);
    scenery(scene,r,parts,space);
    const filled=new Set(space.accents.map(({box})=>Math.floor((box.left+box.right)/2/(r.w*32)*5)));
    expect(filled.size,`seed ${seed}, biome ${id}, map ${v}`).toBeGreaterThanOrEqual(4);
    expect(space.accents.length).toBeGreaterThan(20);
    expect(Math.max(...space.accents.map(({box})=>space.density(box)))).toBeLessThanOrEqual(VIEW_BUDGET+1e-8);
  }
},16000);

it('cuts organic apertures differently instead of recolouring a masonry arch',async()=>{
  const {naturalRelicInside}=await import('../src/rendering/wall-surface');
  const material=(theme:string)=>Array.from({length:64*84},(_,i)=>naturalRelicInside(theme,i%64,Math.floor(i/64),64,84));
  const swamp=material('panta'),ice=material('gel'),stone=material('fortalesa');
  expect(swamp).not.toEqual(ice);
  expect(stone.every(Boolean)).toBe(true);
  expect(swamp[32+42*64]).toBe(true);
  expect(swamp[32+4*64]).toBe(false);
  expect(swamp[32+83*64]).toBe(false);
});
