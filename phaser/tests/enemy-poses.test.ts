import {readFileSync} from 'node:fs';
import {describe,it,expect} from 'vitest';
import {Arena} from '../src/world/arena';
import {enemyPose,enemyFacing} from '../src/animations/poses';
import type {Fixture} from '../src/core/types';
const f=JSON.parse(readFileSync('phaser-audit/fixture.json','utf8')) as Fixture;
describe('Native authored enemy animation timing',()=>{
  it('archer uses four aim cells followed by nine release cells and preserves shot facing',()=>{
    const a=new Arena(f),e=a.enemies.find(x=>x.spec.sheet==='archer')!;
    e.enter('windup',.55);
    expect(enemyPose(f,e).index).toBe(0);
    e.age=.45;e.timer=.1;
    expect(enemyPose(f,e).index).toBe(3);
    e.enter('idle',0);e.shotAt=e.time;e.shotFace=-1;e.face=1;
    expect(enemyPose(f,e).index).toBe(4);
    expect(enemyFacing(e,enemyPose(f,e))).toBe(-1);
    e.time+=.41;
    expect(enemyPose(f,e).index).toBe(12);
    e.time+=.02;
    expect(enemyPose(f,e).sheet).toBe('archer_idle');
    expect(enemyFacing(e,enemyPose(f,e))).toBe(1);
  });
  it('walk phase is distance based rather than render frequency based',()=>{
    const a=new Arena(f),e=a.enemies.find(x=>x.spec.sheet==='skeleton')!;
    e.vx=100;e.walkPhase=.25;
    const before=enemyPose(f,e);
    e.age+=5;e.time+=5;
    expect(enemyPose(f,e)).toEqual(before);
    e.walkPhase=.75;
    expect(enemyPose(f,e).index).toBeGreaterThan(before.index);
  });
});
