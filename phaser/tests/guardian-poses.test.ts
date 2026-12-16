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
