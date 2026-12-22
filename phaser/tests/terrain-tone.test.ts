import {describe,expect,it} from 'vitest';
import {ledgeKind,terrainPalette} from '../src/rendering/terrain-tone';
describe('llegibilitat del terreny',()=>{
 it('ressalta superfícies amb col·lisió i diferencia les plataformes baixables',()=>{
  const grid=['.##..S','.#.=.#','######'];
  expect(ledgeKind(grid,3,1)).toBe('oneWay');
  expect(ledgeKind(grid,2,2)).toBe('stone');
  expect(ledgeKind(grid,1,1)).toBeNull();
  expect(ledgeKind(grid,5,1)).toBeNull();
  expect(ledgeKind(grid,0,1)).toBeNull();
  expect(ledgeKind(grid,-1,1)).toBeNull();
 });
 it('dona una vora diferent a cada ambient conegut sense alterar la graella',()=>{
  const keys=['coves','mines','panta','gel','cristall','tron','fortalesa','cripta','exterior'];
  expect(new Set(keys.map(k=>terrainPalette(k).rim)).size).toBe(keys.length);
  expect(terrainPalette('desconegut')).toEqual(terrainPalette('coves'));
 });
});
