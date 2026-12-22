import {readFileSync} from 'node:fs';
import {describe,it,expect} from 'vitest';
import {Arena} from '../src/world/arena';
import {Tiles} from '../src/physics/tiles';
import type {Fixture} from '../src/core/types';
const f=JSON.parse(readFileSync('phaser-audit/fixture.json','utf8')) as Fixture;
describe('Native enemy stun transition',()=>{
  it('finishes the final stun step before resuming locomotion',()=>{
    const a=new Arena(f),e=a.enemies.find(x=>x.spec.sheet==='archer')!;
    const grid=['####################',...Array.from({length:10},()=> '#..................#'),'####################'];
    const tiles=new Tiles(grid,32),floor=352;
    e.x=160;e.y=floor-e.h;e.prevX=e.x;e.prevY=e.y;e.ground=true;e.vx=-15;e.vy=0;e.stun=.003;e.cool=2;e.state='idle';
    a.p.x=260;a.p.y=floor-a.p.h;
    const start=e.x,dt=1/60;
    e.step(dt,a.p,f,tiles,()=>{},true);
    expect(e.vx).toBe(0);
    expect(e.x).toBe(start);
    expect(e.stun).toBeLessThanOrEqual(0);
    e.step(dt,a.p,f,tiles,()=>{},true);
    expect(e.vx).toBeCloseTo(-520*dt);
    expect(e.x).toBeLessThan(start);
  });
});
