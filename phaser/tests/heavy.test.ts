import {readFileSync} from 'node:fs';
import {describe,expect,it} from 'vitest';
import type {ActorSpec,Fixture} from '../src/core/types';
import {Enemy} from '../src/enemies/enemy';
import {heavyAI,heavyCrush,heavyTouch} from '../src/enemies/heavy';
import {Arena} from '../src/world/arena';

type Trial={
  name:string;spec:Pick<ActorSpec,'x'|'y'|'w'|'h'|'face'|'stepUp'|'dmg'|'hp'|'sheet'>;
  grid:string[];py:number;blocked:number;steps:[number,...unknown[]][];
};
const f=JSON.parse(readFileSync('phaser-audit/fixture.json','utf8')) as Fixture;
const cases=JSON.parse(readFileSync('phaser-audit/heavy-traces.json','utf8')) as Trial[];
const dt=1/60;

function actor(trial:Trial){
  const spec=trial.spec;
  return new Enemy({...f.actors[0],...spec,maxHp:spec.hp,ground:true,boss:false,
    armor:true,vulnerability:1,patrolDir:1,cool:0,flying:false});
}

describe('Ordinary heavy enemies against the native AI and swept body movement',()=>{
  it('covers both ogre attacks, charge endings and blocked openings',()=>{
    expect(cases).toHaveLength(8);
    expect(cases.reduce((count,row)=>count+row.steps.length,0)).toBe(1408);
    const states=new Set(cases.flatMap(row=>row.steps.map(t=>t[1])));
    for(const state of ['windup','charge','dizzy','slam','leap','land_attack','recover'])expect(states.has(state)).toBe(true);
  });
  for(const trial of cases)it(trial.name,()=>{
    const a=new Arena({...f,grid:trial.grid}),e=actor(trial);
    const hits:number[][]=[];
    a.p.y=trial.py;
    a.p.damage=(amount,x)=>{hits.push([amount,x]);return true};
    trial.steps.forEach(([px,...expected],tick)=>{
      a.p.x=px;
      e.cool=Math.max(0,e.cool-dt);
      heavyAI(e,a,dt,tick>=trial.blocked);
      e.vy=Math.min(f.maxFall,e.vy+f.gravity*dt);
      a.tiles.move(e,dt);
      const projectiles=a.shots.filter(s=>s.active).map(s=>{
        s.active=false;
        return [s.kind,s.x,s.y,s.vx,s.vy,s.dmg,s.life,s.w,s.h,s.hostile,s.kb,s.color];
      });
      const actual=[e.state,e.face,e.x,e.y,e.vx,e.vy,e.ground,e.cool,e.timer,
        e.armor,e.vulnerability,heavyTouch(e),a.cues.splice(0),hits.splice(0),projectiles];
      expect(actual,trial.name+' tick '+tick).toEqual(expected);
    });
  });
  it('keeps the inherited Golem crush multiplier out of the guardian',()=>{
    for(const sheet of ['ogre','golem','minotaur']){
      const e=actor(cases.find(t=>t.spec.sheet===sheet)!);
      expect(heavyCrush(e)).toBe(sheet==='minotaur'?1:1.5);
      const before=e.hp;
      e.hit(10,1,0,['crush']);
      expect(before-e.hp).toBeCloseTo(sheet==='minotaur'?14:21);
    }
    expect(heavyCrush(new Arena(f).ogre.e)).toBe(1);
  });
});
