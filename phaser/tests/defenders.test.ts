import {readFileSync} from 'node:fs';
import {describe,it,expect} from 'vitest';
import type {ActorSpec,Fixture} from '../src/core/types';
import {Enemy} from '../src/enemies/enemy';
import {defenderAI,guardDamage} from '../src/enemies/defenders';
import {Arena} from '../src/world/arena';

const fixture=JSON.parse(readFileSync('phaser-audit/fixture.json','utf8')) as Fixture;
type Step=[number,number,number,string,number,number,number,number,number,number,number,number,string[],number[][],unknown[][]];
type Trial={name:string;spec:ActorSpec;rare:boolean;grid:string[];steps:Step[]};
const trials=JSON.parse(readFileSync('phaser-audit/defender-traces.json','utf8')) as Trial[];
const source=fixture.actors.find(e=>e.sheet==='skeleton')!;
const dt=1/60;

function setup(trial:Trial){
  const arena=new Arena({...fixture,grid:trial.grid});
  const e=new Enemy({...source,...trial.spec,initialTime:0,ground:true,cool:0,maxHp:trial.spec.hp});
  const ally=new Enemy({...source,sheet:'knight',x:345-source.w/2,y:288-source.h,hp:44,maxHp:110});
  arena.enemies.splice(0,arena.enemies.length,e,ally);
  if(trial.rare)e.variant=trial.spec.sheet==='mage'?'mage':'knight';
  const values=[.75,40.5/201]; // native test chooses right, 220 px
  e.random=()=>values.shift()??0;
  return {arena,e,ally};
}

describe('Installed Knight.ai and Mage.ai',()=>{
  for(const trial of trials)it('matches decision timers, hits, volleys and allies for '+trial.name,()=>{
    const {arena:a,e,ally}=setup(trial);
    let hits:number[][]=[];
    a.p.damage=(amount,x)=>{hits.push([amount,x]);return true};
    trial.steps.forEach((row,i)=>{
      const [x,y,blind,...expected]=row;
      a.p.x=x;a.p.y=y;e.blind=blind;
      e.time+=dt;e.cool=Math.max(0,e.cool-dt);
      defenderAI(e,a,dt,true);
      const projectiles=a.shots.filter(s=>s.active).map(s=>{
        s.active=false;
        return [s.x,s.y,s.vx,s.vy,s.dmg,s.life,s.w,s.h,s.hostile,s.kb,s.color];
      });
      const result=[e.state,e.face,e.x,e.y,e.vx,e.cool,e.state==='idle'?0:e.timer,e.alpha??255,
        ally.hp,a.cues.splice(0),hits,projectiles];
      // Trigonometric libraries differ beyond the precision used by the game.
      const round=(value:unknown)=>JSON.parse(JSON.stringify(value,
        (_,v)=>typeof v==='number'?Math.round(v*1e8)/1e8:v));
      expect(round(result),'tick '+i).toEqual(round(expected));
      hits=[];
    });
  });
  it('resolves frontal guard, guard break, recovery and bypasses',()=>{
    const {e,arena}=setup(trials.find(t=>t.spec.sheet==='knight')!);
    expect(guardDamage(e,60,-1,[],arena)).toBe(6);
    expect(arena.cues).toEqual(['land']);
    expect(guardDamage(e,60,1,[])).toBe(60);
    for(const tag of ['magic','explosion'])expect(guardDamage(e,60,-1,[tag])).toBe(60);
    expect(guardDamage(e,60,-1,['guard_break'])).toBe(60);
    expect(e).toMatchObject({state:'stagger',timer:.6,vx:0});
    for(const state of ['attack','windup'] as const){
      e.enter(state,.2);
      expect(guardDamage(e,60,-1,[])).toBe(60);
    }
    e.enter('recover',.36);
    expect(guardDamage(e,60,-1,[])).toBe(6);
    e.variant='knight';
    expect(guardDamage(e,60,-1,[])).toBe(60);
  });
  it('a hit interrupts healing and the mage cannot channel twice',()=>{
    const trial=trials.find(t=>t.name==='ally channel')!;
    const {e,arena:a,ally}=setup(trial);
    [a.p.x,a.p.y]=trial.steps[0];
    defenderAI(e,a,dt,true);
    expect(e.state).toBe('n3_channel');
    guardDamage(e,10,1,[]);
    expect(e).toMatchObject({state:'idle',cool:.85});
    e.cool=0;
    defenderAI(e,a,dt,true);
    expect(e.state).toBe('windup');
    expect(ally.hp).toBe(44);
  });
});
