import {readFileSync} from 'node:fs';
import {expect,it} from 'vitest';
import {createAttack} from '../src/combat/attack';
import type {Fixture} from '../src/core/types';
import {Enemy} from '../src/enemies/enemy';
import {Arena} from '../src/world/arena';
import {attackTell} from '../src/enemies/tells';

const f=JSON.parse(readFileSync('public/fixture/fixture.json','utf8')) as Fixture;
const dt=1/60;
function field(kind:string,stage:number,boss=false){
  const a=new Arena({...f,exploring:true,enemyTactics:stage});
  a.enemyPolish=true;
  const e=new Enemy({...f.roster![kind].sizes.mitja,boss,ground:true,cool:0});
  a.enemies.splice(0,a.enemies.length,e);
  a.tiles.clear=()=>true;a.tiles.solid=()=>false;
  a.p.y=e.y+e.h-a.p.h;
  a.p.x=e.cx+150-a.p.w/2;
  a.p.vx=240;
  return {a,e,tick:(shoot=()=>{})=>e.step(dt,a.p,a.f,a.tiles,shoot,true,{remaining:1},a)};
}
it('later field archers lead visible travel, but lock the advertised shot before release',()=>{
  let last=-1;
  for(const stage of [0,2,4,7]){
    const {a,e,tick}=field('Archer',stage);
    e.enter('windup',.21);
    tick();
    const aim=attackTell(e)!.aimX!;
    expect(aim-a.p.cx).toBeGreaterThan(last);
    expect(aim-a.p.cx).toBeLessThanOrEqual(52);
    last=aim-a.p.cx;
    expect(e.aimLocked).toBe(true);
    a.p.x-=260;a.p.vx=-245;
    let fired=0;
    for(let i=0;i<17;i++)tick(()=>{fired++;expect(e.tx).toBe(aim)});
    expect(fired).toBe(1);
  }
});
it('late archers do not update a target behind the wall, and bosses retain their basic tracking',()=>{
  const {a,e,tick}=field('Archer',7);
  e.enter('windup',.21);
  const old=a.p.cx-60;
  e.trackAim(old,a.p.cy);
  a.tiles.clear=()=>false;
  tick();
  expect(e.tx).toBe(old);
  const boss=field('Archer',7,true);
  boss.e.enter('windup',.21);boss.tick();
  expect(boss.e.tx).toBe(boss.a.p.cx);
});
it('later skeletons use a short retreat against a visible heavy tell, but not off a ledge',()=>{
  function step(stage:number,safe:boolean,visible:boolean){
    const {a,e,tick}=field('Skeleton',stage);
    a.p.x=e.cx+62-a.p.w/2;
    a.p.attack=createAttack({...f.weapons.gran,startup:.36},0,-1);
    a.tiles.safeStep=()=>safe;a.tiles.clear=()=>visible;
    tick();
    return e;
  }
  expect(step(0,true,true).vx).toBeGreaterThanOrEqual(0);
  expect(step(7,true,true).vx).toBeLessThan(-100);
  expect(step(7,false,true).vx).toBeGreaterThanOrEqual(0);
  expect(step(7,true,false).vx).toBe(step(0,true,false).vx);
});
