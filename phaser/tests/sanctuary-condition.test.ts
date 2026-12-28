import {readFileSync} from 'node:fs';
import {expect,it} from 'vitest';
import type {Book} from '../src/narrative/history';
import {sanctuaryWear} from '../src/sanctuary/condition';
import {isStation,stationLinks,stations} from '../src/sanctuary/stations';
import {paintSupplyRecess,supplyRecess} from '../src/rendering/supply-recess';

const book:Book=JSON.parse(readFileSync('public/fixture/home/home.json','utf8'));

it('grounds the sanctuary ruin details and clears them as the halls are restored',()=>{
  let grewAtStart=0;
  for(const [id,col,floor] of book.bays){
    const stages=[0,1,2,3].map(n=>sanctuaryWear(book.grid,id,col,floor,n));
    expect(stages[0]).toEqual(sanctuaryWear(book.grid,id,col,floor,0));
    const sized=stages.map(s=>s.ledges.length+s.roots.length+s.cracks.length);
    expect(sized[0]).toBeGreaterThan(sized[1]);expect(sized[1]).toBeGreaterThan(sized[2]);expect(sized[2]).toBeGreaterThan(sized[3]);
    expect(sized[3]).toBe(0);
    for(const {x,y} of stages[0].ledges){
      expect(book.grid[y/32][Math.floor(x/32)]).toBe('#');
      expect(book.grid[y/32-1][Math.floor(x/32)]).toBe('.');
    }
    for(const {x,y} of stages[0].roots){
      expect(book.grid[y/32-1][Math.floor(x/32)]).toBe('#');
      expect(book.grid[y/32][Math.floor(x/32)]).toBe('.');
    }
    grewAtStart+=stages[0].roots.length;
  }
  expect(grewAtStart).toBeGreaterThan(0);
});
it('defines a distinct landing panel for every physical service without removing shortcuts',()=>{
  const keys=book.fixtures.map(([id])=>id);
  expect(keys.every(isStation)).toBe(true);
  if(!keys.every(isStation))throw Error('Missing fixture');
  expect(new Set(keys.map(id=>stations[id].title)).size).toBe(keys.length);
  expect(stationLinks('armory')).toContain('forge');
  expect(stationLinks('classes')).toContain('play');
  expect(stationLinks('play')).toContain('hall');
});
it('changes only the two actual striped supply reliefs and removes external silhouettes',()=>{
  expect(['relic-0','relic-1','relic-2'].map(f=>supplyRecess('mines',f))).toEqual([true,false,false]);
  expect(['relic-0','relic-1','relic-2'].map(f=>supplyRecess('tron',f))).toEqual([false,false,true]);
  const a=new Uint8ClampedArray(102*134*4),b=a.slice().fill(255),c=a.slice();
  paintSupplyRecess(a,102,134,'mines');paintSupplyRecess(b,102,134,'mines');paintSupplyRecess(c,102,134,'tron');
  expect(a).toEqual(b);expect(c).not.toEqual(a);
  for(const [x,y,alpha] of [[0,115,0],[0,132,0],[49,8,255],[50,84,255],[50,129,255]]){
    expect(a[(y*102+x)*4+3]).toBe(alpha);
  }
  expect(a.reduce((n,v,i)=>n+(i%4===3&&v>0?1:0),0)).toBeGreaterThan(8000);
});
