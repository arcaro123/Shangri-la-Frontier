import {readFileSync} from 'node:fs';
import {describe,it,expect} from 'vitest';
import {Arena} from '../src/world/arena';
import {enemyAlpha,enemyPose,enemyFacing} from '../src/animations/poses';
import type {Action,Fixture} from '../src/core/types';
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
  it('reverses the walk cycle on retreat and idles against a wall',()=>{
    const e=new Arena(f).enemies.find(x=>x.spec.sheet==='archer')!;
    e.walkPhase=.25;e.face=1;e.vx=-100;
    expect(enemyPose(f,e)).toMatchObject({sheet:'archer_walk',index:9});
    e.vx=100;
    expect(enemyPose(f,e).index).toBe(3);
    e.hitWall=1;e.moved=0;
    expect(enemyPose(f,e).sheet).toBe('archer_idle');
  });
  it('keeps wing beats during hover without overriding an attack or a hit',()=>{
    const e=new Arena(f).enemies.find(x=>x.spec.sheet==='bat')!;
    e.flightPhase=.25;
    expect(enemyPose(f,e)).toMatchObject({sheet:'bat_walk',index:2});
    e.flightPhase=.65;
    expect(enemyPose(f,e).index).toBe(5);
    e.enter('windup',.45);
    expect(enemyPose(f,e).sheet).toBe('bat_attack');
    e.hit(1,-1,30);
    expect(enemyPose(f,e).sheet).toBe('bat_hurt');
  });
  it('holds the final archer defeat cell before the longer native fade',()=>{
    const e=new Arena(f).enemies.find(x=>x.spec.sheet==='archer')!;
    e.hit(e.hp,1,0);
    e.age=1.5;
    expect(enemyPose(f,e)).toMatchObject({sheet:'archer_death',index:12});
    expect(enemyAlpha(f,e)).toBe(1);
    e.age=13/14+.65+.3;
    expect(enemyAlpha(f,e)).toBeCloseTo(.5,2);
    e.age=13/14+1.25;
    expect(enemyAlpha(f,e)).toBe(0);
  });
  it('matches cells drawn in the native arena through retreat, pursuit, impact and defeat',()=>{
    // Samples observed via pixel_enemies.frame with the exported input script.
    const samples:[number,string,string,number,number][]=[
      [1,'archer','walk',11,1],[42,'bat','walk',2,-1],
      [77,'skeleton','walk',5,1],[104,'archer','attack',4,1],
      [155,'archer','hurt',0,1],[180,'archer','death',0,1],
      [184,'archer','death',1,1],[274,'skeleton','walk',9,1],
      [278,'skeleton','attack',0,1],[309,'archer','death',12,1],
      [354,'skeleton','walk',3,-1],[355,'skeleton','walk',4,-1],
      [393,'skeleton','hurt',0,-1],[401,'skeleton','hurt',6,1],
      [529,'skeleton','walk',6,-1],[575,'skeleton','walk',5,1],
      [600,'bat','walk',3,1],
    ];
    const arena=new Arena(f);
    let held=new Set<Action>(),drawn=0;
    const archer=arena.enemies.find(e=>e.spec.sheet==='archer')!;
    for(const actions of f.script){
      const pressed=new Set(actions.filter(name=>!held.has(name)));
      held=new Set(actions);
      arena.step(1/60,{held,pressed});
      if(enemyAlpha(f,archer)>0)drawn++;
      for(const [tick,name,role,index,face] of samples){
        if(arena.ticks!==tick)continue;
        const e=arena.enemies.find(e=>e.spec.sheet===name)!;
        const pose=enemyPose(f,e);
        expect([pose.sheet,pose.index,enemyFacing(e,pose)],name+' tick '+tick)
          .toEqual([name+'_'+role,index,face]);
      }
    }
    expect(arena.ticks).toBe(600);
    expect(drawn).toBe(309);
  });
});
