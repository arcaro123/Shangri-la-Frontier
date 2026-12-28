import {readFileSync} from 'node:fs';
import {expect,it} from 'vitest';
import {adaptiveAttack,tacticalWeight} from '../src/bosses/adaptive';
import {bossPace} from '../src/bosses/progression';
import type {Fixture} from '../src/core/types';
import {Arena} from '../src/world/arena';

const base=JSON.parse(readFileSync('public/fixture/fixture.json','utf8')) as Fixture;
const close={distance:50,playerAirborne:false,nearWall:false};
const far={...close,distance:370};

function expeditionGuardian(guardianId:string,biome:number){
  const a=new Arena({...base,actors:[base.bosses![guardianId]],guardianId});
  a.bindGuardian(a.enemies[0],bossPace(biome));
  return a;
}
function dragon(distance:number,draw:number){
  const a=expeditionGuardian('DragonBoss',1),b=a.director!;
  a.p.x=b.e.cx-distance-a.p.w/2;
  b.random=()=>draw;b.idle=0;b.step(1/60);
  return b;
}

it('same random draw produces a different attack in range and from afar',()=>{
  expect(dragon(48,.30).action).toBe('combo');
  expect(dragon(360,.30).action).toBe('breath');
  expect(tacticalWeight('DragonBoss','combo',{...close,playerAirborne:true}))
    .toBeLessThan(tacticalWeight('DragonBoss','combo',close));
  expect(tacticalWeight('CapitaBoss','charge',{...far,nearWall:true}))
    .toBeLessThan(tacticalWeight('CapitaBoss','charge',far));
});

it('does not force a three-beat cycle or hard alternation and does not spam one move',()=>{
  const keys=['combo','breath','leap'];
  expect(adaptiveAttack('DragonBoss',keys,['combo'],close,0)).toBe('combo');
  expect(adaptiveAttack('DragonBoss',keys,['combo','combo'],close,0)).toBe('breath');
  const actual:string[]=[];
  for(const draw of [0,.5,0,.62,.48,.97,.45,.8,.82,0,.12,.02]){
    actual.push(adaptiveAttack('DragonBoss',keys,actual,close,draw));
  }
  expect(new Set(actual).size).toBe(3);
  expect(actual.slice(3).some((key,i)=>key!==actual[i])).toBe(true);
  expect(actual.some((key,i)=>key===actual[i-1]&&key===actual[i-2])).toBe(false);
  expect(adaptiveAttack('KingBoss',['aimed','dive'],['aimed'],far,0)).toBe('aimed');
});

it('uses campaign reaction time even when the very first move is chosen by distance',()=>{
  const b=dragon(48,.30);
  expect(b.action).toBe('combo');
  expect(b.a.hazards).toHaveLength(0);
  b.step(1/60);
  expect(b.tele).toBeCloseTo(.58+bossPace(1).warning);
  expect(b.a.hazards).toHaveLength(0);
});

it('chooses Ogre moves based on range with an identical seed',()=>{
  function first(distance:number){
    const a=expeditionGuardian('CapitaBoss',0),b=a.guardian!;
    b.seed=900;b.idle=0;
    b.tickScript(1/60,{cx:b.e.cx+distance});
    return b.action;
  }
  expect(first(30)).toBe('swipe');
  expect(first(420)).toBe('charge');
});
