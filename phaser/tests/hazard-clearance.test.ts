import {readFileSync} from 'node:fs';
import {expect,it} from 'vitest';
import {Tiles} from '../src/physics/tiles';
import {Legacy,sanctuaryWallColumn} from '../src/narrative/history';
import {generateRegion} from '../src/world/generation';
import {Room} from '../src/world/generation/room';
import {staggerRepeatedDecks} from '../src/world/generation/hazard-clearance';

const read=(path:string)=>JSON.parse(readFileSync(path,'utf8'));
const rules=read('public/fixture/world/rules.json');
it('offsets an identical lower bridge without replacing its climbable centre',()=>{
  const r=new Room(rules,3,300,'compact-flat-biome');
  r.rows=Array.from({length:20},(_,i)=>[...(i===7||i===10?'####=====####':'####.....####')]);
  r.w=r.rows[0].length;r.h=r.rows.length;
  staggerRepeatedDecks(r);
  expect(r.rows[7].join('')).toBe('####=====####');
  expect(r.rows[10].slice(4,9).filter(t=>t==='=')).toHaveLength(3);
  expect(r.rows[10][6]).toBe('=');
});
it('keeps pressure plates on clear jumpable floor throughout both expedition routes',()=>{
  const seen=new Set<number>();
  for(const id of [0,1,2,3,4,5,6,7])for(const layout of ['compact-flat-biome','compact-flat-biome-alt'] as const){
    const r=generateRegion(rules,id,31749,undefined,layout);
    for(const o of r.objects.filter(o=>o.kind==='trap'&&o.id==='spikes')){
      const col=Math.floor(o.x/32),row=o.y/32;
      for(const x of [col-2,col-1,col,col+1,col+2]){
        expect(r.grid[row][x]).toBe('#');
        for(const y of [row-1,row-2,row-3])expect(r.grid[y][x]).toBe('.');
      }
      seen.add(id);
    }
  }
  expect(seen.size).toBeGreaterThanOrEqual(6);
},45000);
it('west wall stops player physics inside the sanctuary image and leaves the guide accessible',()=>{
  const book=read('public/fixture/home/home.json');
  const r=new Legacy(book).region(),wall=sanctuaryWallColumn*32;
  const tiles=new Tiles(r.grid,32);
  const p={x:r.start[0],y:r.start[1]-44,w:24,h:44,prevX:0,prevY:0,vx:-500,vy:0,ground:true,stepUp:true};
  for(let i=0;i<60;i++)tiles.move(p,1/60);
  expect(p.x).toBe(wall);
  const tutorial=book.fixtures.find((f:unknown[])=>f[0]==='tutorial');
  expect(tiles.clear(wall+2,p.y+22,tutorial[1],tutorial[2]-22)).toBe(true);
  expect(book.grid).not.toEqual(r.grid);
});
