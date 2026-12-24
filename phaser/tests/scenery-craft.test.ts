import {materialFor} from '../src/rendering/miniature-material';
import {accentsFor,ageSceneWall} from '../src/rendering/scene-material';
import {describe,expect,it} from 'vitest';
import {biomeDecor} from '../src/rendering/biome-decor-art';
import {craft,paintVault,sculptPixels} from '../src/rendering/scenery-craft';
import {paintSceneProp, type ScenePlacement} from '../src/rendering/story-scenery';
import {storyScenery} from '../src/rendering/story-scenery-art';
import type Phaser from 'phaser';
describe('biome scenery form and material',()=>{
  it('distinguishes all eight arch silhouettes without any palette data',()=>{
    const signatures=Object.keys(biomeDecor).map(theme=>{
      const marks:string[]=[];
      const p={rec:()=>{},pol:()=>{},stroke:(_c:number,_a:number,coords:number[][])=>{marks.push(JSON.stringify(coords))}};
      paintVault(theme,p,1);
      expect(marks.length).toBeGreaterThan(6);
      return JSON.stringify([craft(theme).rim,marks[0]]);
    });
    expect(new Set(signatures).size).toBe(8);
  });
  it('refines all eighty miniatures into unique one-pixel relief without changing their bounds',()=>{
    const sculpted=new Set<string>();
    for(const s of Object.values(biomeDecor))for(const art of s.art){
      const shape=sculptPixels(art);
      expect(shape).toHaveLength(art.rows.length*2);
      expect(shape[0]).toHaveLength(Math.max(...art.rows.map(r=>r.length))*2);
      expect(shape.join('')).toMatch(/[345]/);
      expect(sculptPixels(art)).toEqual(shape);
      sculpted.add(shape.join('/'));
    }
    expect(sculpted.size).toBe(80);
  });
  it('uses a hull with no wheels in the swamp and local structural profiles in the maps',()=>{
    expect(storyScenery.panta[1].props[0][0]).toBe('boat');
    const marks:unknown[]=[];
    const g={fillStyle:()=>g,lineStyle:()=>g,fillRect:(...a:unknown[])=>{marks.push(a);return g;},
      fillPoints:(x:unknown)=>{marks.push(x);return g;},strokePoints:(x:unknown)=>{marks.push(x);return g;}};
    const s={x:0,y:0,size:1,wear:1,flip:false} as ScenePlacement;
    const record=(k:'boat'|'cart')=>{marks.length=0;paintSceneProp(g as unknown as Phaser.GameObjects.Graphics,[k,0,1],s,biomeDecor.mines,0,'mines');return JSON.stringify(marks);};
    expect(record('boat')).not.toBe(record('cart'));
  });
});

it('assigns a material to every miniature and changes its carved pixels',()=>{
  let count=0;
  for(const set of Object.values(biomeDecor))for(const art of set.art){
    expect(materialFor(art),art.name).toBeTruthy();
    const plain=sculptPixels({...art}),aged=sculptPixels(art);
    expect(aged,art.name).not.toEqual(plain);
    expect(aged.every((r,y)=>[...r].every((v,x)=>v==='.'||plain[y][x]!=='.'))).toBe(true);
    count++;
  }
  expect(count).toBe(80);
});

it('gives every tableau two distinct, mirrored wall wear traces',()=>{
  let count=0;
  const signatures=new Set<string>();
  for(const set of Object.values(storyScenery))for(const scene of set){
    expect(accentsFor(scene),scene.name).toHaveLength(2);
    const marks:unknown[][]=[];
    ageSceneWall(scene,62,75,false,(...args)=>marks.push(args));
    expect(marks.length).toBeGreaterThanOrEqual(8);
    const mirrored:unknown[][]=[];
    ageSceneWall(scene,62,75,true,(...args)=>mirrored.push(args));
    expect(mirrored).not.toEqual(marks);
    signatures.add(JSON.stringify(marks));
    count++;
  }
  expect(count).toBe(40);
  expect(signatures.size).toBe(40);
});
