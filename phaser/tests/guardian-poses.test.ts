import {readFileSync} from 'node:fs';
import {describe,it,expect} from 'vitest';
import {Arena} from '../src/world/arena';
import {enemyPose} from '../src/animations/poses';
import type {Fixture} from '../src/core/types';
import type {EnemyState} from '../src/enemies/enemy';
import type {Pattern} from '../src/bosses/ogre';
const f=JSON.parse(readFileSync('phaser-audit/fixture.json','utf8')) as Fixture;
// Expected role/index pairs evaluated from the actual original
// full_enemy_animation.py::boss_pose with the authored ogre clip counts.
type Case=[EnemyState,number,number,number,number,number,Pattern,number,number,number,string,number];
const cases:Case[]=[
 ['idle',0,0,0,-10,0,'charge',0,0,0,'idle',7],
 ['idle',0,0,0,-10,0,'charge',0,0,85,'walk',2],
 ['windup',.3,.65,0,-10,.35,'charge',0,0,0,'attack',3],
 ['windup',.3,.53,0,-10,.23,'slam',0,0,0,'special',1],
 ['leap',0,.53,0,0,.35,'slam',0,0,0,'special',6],
 ['land_attack',0,.53,0,0,.3,'slam',0,0,0,'special',10],
 ['dizzy',0,.65,0,-10,.4,'charge',0,0,0,'hurt',5],
 ['charge',0,.65,0,0,.4,'charge',0,0,480,'attack',9],
 ['attack',0,.53,.2,.1,.1,'swipe',0,0,0,'attack',7],
 ['idle',0,.53,0,.3,.1,'swipe',0,0,0,'attack',10],
 ['idle',0,.53,0,.5,.1,'swipe',0,0,0,'idle',7],
 ['idle',0,.53,0,-10,.1,'swipe',.14,0,0,'hurt',6],
 ['idle',0,.53,0,-10,.1,'swipe',0,.6,0,'attack',2]
];
describe('Native guardian pose selector',()=>{
 for(const [i,row] of cases.entries())it('matches native sample '+i,()=>{
   const arena=new Arena(f),o=arena.ogre,e=o.e;
   const [state,tele,tell,swing,actionAge,age,action,hurt,warning,vx,role,index]=row;
   const t=2.375;o.time=t-(e.spec.initialTime??0);e.time=t;
   Object.assign(e,{state,age:t-(t-age),vx,hurtUntil:hurt?t+hurt:0});
   Object.assign(o,{tele,tell,swing,action,actionAt:o.time-actionAge});
   o.special.warning=warning;
   const pose=enemyPose(f,e,o);
   expect([pose.sheet,pose.index]).toEqual(['ogre_'+role,index]);
 });
});

describe('Native guardian exact cell boundaries from run 49830491289',()=>{
 const samples=[
  {state:'land_attack',time:2.897645703590488,entered:2.7476457035904884,age:.15,index:9,sheet:'ogre_special'},
  {state:'land_attack',time:3.0476457035904874,entered:2.7476457035904884,age:.3,index:10,sheet:'ogre_special'},
  {state:'land_attack',time:3.197645703590487,entered:2.7476457035904884,age:.44999999999999996,index:11,sheet:'ogre_special'},
  {state:'charge',time:5.714312370257145,entered:4.914312370257148,age:.8000000000000008,index:12,sheet:'ogre_attack'},
 ] as const;
 for(const [i,s] of samples.entries())it('replays observed mismatch '+i,()=>{
  const a=new Arena(f),o=a.ogre,e=o.e;
  e.time=s.entered;e.enter(s.state,0);e.time=s.time;e.age=s.age;
  o.time=s.time-(e.spec.initialTime??0);
  o.tele=0;o.swing=0;o.action=s.state==='charge'?'charge':'slam';
  const p=enemyPose(f,e,o);
  expect([p.sheet,p.index]).toEqual([s.sheet,s.index]);
 });
});
