import {readFileSync} from 'node:fs';
import {describe,it,expect} from 'vitest';
import {Arena} from '../src/world/arena';
import type {Fixture,Action} from '../src/core/types';
const f=JSON.parse(readFileSync('phaser-audit/fixture.json','utf8')) as Fixture;
describe('Native HUD health feedback',()=>{
 it('lags damage at 55 health points per simulation second without changing health',()=>{
  const a=new Arena(f),p=a.p,dt=1/60;
  const initial=p.hp;
  expect(p.damage(1,p.cx+50)).toBe(true);
  const target=p.hp;
  expect(target).toBeLessThan(initial);
  expect(p.shownHp).toBe(initial);
  const input={held:new Set<Action>(),pressed:new Set<Action>()};
  p.step(dt,input,a.tiles,()=>{});
  expect(p.shownHp).toBeCloseTo(Math.max(target,initial-55*dt),8);
  expect(p.hp).toBe(target);
  for(let i=0;i<120;i++)p.step(dt,input,a.tiles,()=>{});
  expect(p.shownHp).toBe(target);
  expect(p.hp).toBe(target);
 });
});
