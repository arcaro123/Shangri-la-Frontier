import {readFileSync} from 'node:fs';
import {expect,it} from 'vitest';
import type {Fixture} from '../src/core/types';
import {Arena} from '../src/world/arena';
import {Director} from '../src/bosses/director';
import {bossPace} from '../src/bosses/progression';
import {minesDragonStatus} from '../src/bosses/mines-dragon';

const f=JSON.parse(readFileSync('public/fixture/fixture.json','utf8')) as Fixture;
function setup(phase:number,biome=1){
  const spec=f.bosses!.DragonBoss;
  const a=new Arena({...f,guardianId:'DragonBoss',actors:[{
    ...spec,hp:spec.maxHp*[1,.5,.2][phase-1],initialTime:0,x:320-spec.w/2,y:f.floor-spec.h
  }]});
  const b=new Director(a,a.enemies[0],'DragonBoss',bossPace(biome));
  b.visualPhase=phase;
  return b;
}
function tick(b:Director){b.e.time+=1/60;b.tickScript(1/60)}

for(const [phase,count,x,label,vx] of [
  [1,6,40,'Alè de foc a l’esquerra',-360],
  [3,8,565,'Alè glaçat a la dreta',360]
] as const)it('makes the Mines breath readable and leaves an opening in phase '+phase,()=>{
  const b=setup(phase);
  b.a.p.x=x;b.begin('breath');tick(b);
  expect(minesDragonStatus(b)?.status).toBe(label);
  b.a.p.x=phase===1?565:40;
  const seen=new Set<object>();
  let releasedAt=0,openedAt=0;
  for(let i=0;i<240&&b.script;i++){
    tick(b);
    for(const s of b.a.shots)if(s.active&&!seen.has(s)){
      seen.add(s);releasedAt=b.time;
      expect(s.vx).toBe(vx);
      expect(s.dmg).toBe(b.e.spec.dmg);
    }
    if(!openedAt&&minesDragonStatus(b)?.status==='El drac agafa aire'){
      openedAt=b.time;
      expect(seen.size).toBe(count);
      expect(b.e.vx).toBe(0);
    }
  }
  expect(seen.size).toBe(count);
  expect(openedAt-releasedAt).toBeGreaterThan(.34);
  expect(b.time-openedAt).toBeGreaterThan(.70);
  expect(minesDragonStatus(b)).toBeUndefined();
});

it('withdraws a cancelled tell and leaves other encounters untouched',()=>{
  const mine=setup(1);
  mine.begin('breath');tick(mine);
  mine.e.hp=mine.e.maxHp*.2;tick(mine);
  expect(minesDragonStatus(mine)).toBeUndefined();
  const other=setup(1,7);
  other.begin('breath');tick(other);
  expect(minesDragonStatus(other)).toBeUndefined();
});
