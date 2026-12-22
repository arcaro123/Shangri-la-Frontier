import {readFileSync} from 'node:fs';
import {describe,expect,it} from 'vitest';
import type {Fixture} from '../src/core/types';
import {Enemy} from '../src/enemies/enemy';
import {packIndicator,social} from '../src/enemies/social';
import {Arena} from '../src/world/arena';

const f=JSON.parse(readFileSync('phaser-audit/fixture.json','utf8')) as Fixture;
const dt=1/60;
function setup(){
  const a=new Arena(f);
  const base=f.actors.find(x=>x.sheet==='skeleton')!;
  a.enemies.length=0;
  const add=(cx:number,id=9000,sheet='skeleton')=>{
    const e=new Enemy({...base,sheet,id:'(0, '+id+')',x:cx-base.w/2,ground:true,
      hp:100,maxHp:100,cool:0});
    a.enemies.push(e);
    return e;
  };
  a.p.x=96-a.p.w/2;
  return {a,add};
}

describe('Native pack tactics',()=>{
  it('uses the actor key to decide who retreats and excludes non-pack species',()=>{
    const {a,add}=setup();
    const archer=add(180,9001,'archer');
    const knight=add(180,9000,'knight');
    const e=add(180);
    for(const o of [archer,knight,e])o.hp=30;
    expect(social(archer,a,dt,true)).toBe(false);
    expect(social(knight,a,dt,true)).toBe(false);
    expect(social(e,a,dt,false)).toBe(false);
    e.ground=false;
    expect(social(e,a,dt,true)).toBe(false);
    e.ground=true;
    expect(social(e,a,dt,true)).toBe(true);
    expect([packIndicator(e),e.vx,e.face,e.cool]).toEqual(['retreat',150,1,.5]);
    a.p.x=230;
    social(e,a,dt,true);
    expect(e.vx).toBe(-150);
  });

  it('heals only after a full channel, capped at 58%, once per enemy',()=>{
    const {a,add}=setup();
    const e=add(290);
    e.hp=30;
    social(e,a,dt,true);
    expect(packIndicator(e)).toBe('heal');
    for(let i=0;i<80;i++)social(e,a,dt,true);
    expect(e.hp).toBe(30);
    for(let i=0;i<2;i++)social(e,a,dt,true);
    expect(e.hp).toBeCloseTo(58);
    expect(packIndicator(e)).toBeNull();
    e.hp=20;
    expect(social(e,a,dt,true)).toBe(false);
  });

  it.each(['hit','stun','pursued','airborne'])('interrupts recovery when %s',reason=>{
    const {a,add}=setup();
    const e=add(220);
    e.hp=20;
    social(e,a,dt,true);
    expect(packIndicator(e)).toBe('retreat');
    social(e,a,dt,false);
    expect(packIndicator(e)).toBe('heal');
    e.cool=0;
    if(reason==='hit')e.hp--;
    if(reason==='stun')e.stun=.1;
    if(reason==='pursued')a.p.x=e.x;
    if(reason==='airborne')e.ground=false;
    expect(social(e,a,dt,true)).toBe(false);
    expect(packIndicator(e)).toBeNull();
    expect(e.cool).toBe(.45);
    e.stun=0;e.ground=true;
    expect(social(e,a,dt,true)).toBe(false);
  });

  it('recruits at most two available allies and stops following on sight or timeout',()=>{
    const {a,add}=setup();
    const e=add(200,9003);
    e.hp=24;
    const target=add(385);
    const ally=add(280,9002,'minotaur');
    const busy=add(300);
    busy.enter('windup',.5);
    social(e,a,dt,true);
    expect(e.vx).toBe(145);
    e.x=315-e.w/2;
    const third=add(435);
    social(e,a,dt,true);
    expect([e,target,ally,busy,third].map(packIndicator)).toEqual([null,'rally','rally',null,null]);
    e.x=180-e.w/2;
    expect(social(target,a,dt,false)).toBe(true);
    expect(target.vx).toBe(-125);
    expect(social(target,a,dt,true)).toBe(false);
    ally.time+=5;
    expect(social(ally,a,dt,false)).toBe(false);
    expect([target,ally].map(packIndicator)).toEqual([null,null]);
  });

  it('shares the path budget and abandons an unreachable retreat after five seconds',()=>{
    const {a,add}=setup();
    const e=add(617,9003);
    a.p.x=350;
    e.hp=30;
    const budget={remaining:0};
    social(e,a,dt,true,budget);
    expect(e.pursuit.motion).toBeNull();
    expect(e.vx).toBe(0);
    expect(e.pursuit.nextPath).toBe(0);
    budget.remaining=1;
    social(e,a,dt,true,budget);
    expect(e.pursuit.nextPath).toBeCloseTo(e.time+.42);
    expect(budget.remaining).toBe(0);
    for(let i=0;i<301;i++)social(e,a,dt,true,budget);
    expect(packIndicator(e)).toBeNull();
    expect(social(e,a,dt,true)).toBe(false);
  });
});
