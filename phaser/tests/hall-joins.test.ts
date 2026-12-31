import {expect,it} from 'vitest';
import {hallJoins} from '../src/sanctuary/hall-joins';

it('grounds a recess on the right ledge and avoids solid overhead stone or open chasms',()=>{
  const grid=Array.from({length:10},()=>'.'.repeat(30).split(''));
  for(const x of [12,13])for(let y=6;y<10;y++)grid[y][x]='#';
  for(let y=7;y<10;y++)grid[y][15]='#';
  grid[4][13]='#';
  const lines=grid.map(row=>row.join(''));
  const before=lines.slice();
  const result=hallJoins(lines,[['a',5,6],['b',22,7]]);
  expect(result).toHaveLength(2);
  expect(result.map(p=>[p.left,p.right,p.floor])).toEqual([[384,416,192],[480,512,224]]);
  expect(lines).toEqual(before);
});
