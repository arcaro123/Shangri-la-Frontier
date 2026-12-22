import {readFileSync} from 'node:fs';
import {describe,expect,it} from 'vitest';
import {Arena} from '../src/world/arena';
import {Enemy} from '../src/enemies/enemy';
import {hangSpider,jumperAI,jumperTouch,splitSlime} from '../src/enemies/jumpers';
import type {EnemySize,Fixture} from '../src/core/types';

const read=(name:string)=>JSON.parse(readFileSync('phaser-audit/'+name+'.json','utf8'));
const f=read('fixture') as Fixture;
type Trial={
  kind:'Spider'|'Slime';scenario:string;
  frames:[Partial<Enemy>,number,number,number,unknown[]][];
};
type Split={size:EnemySize;x:number;y:number;blocked:[number,number,string][];children:unknown[][]};
const data=read('jumper-traces') as {grid:string[];trials:Trial[];splits:Split[]};
function arena(blocked:Split['blocked']=[]){
  const grid=data.grid.map(row=>row.split(''));
  for(const [x,y,tile] of blocked)grid[y][x]=tile;
  return new Arena({...f,grid:grid.map(row=>row.join(''))});
}
const profiles=f.roster!;

describe('Native Slime and Spider decisions',()=>{
  for(const trial of data.trials)it(trial.kind+' '+trial.scenario,()=>{
    const a=arena(),e=new Enemy(profiles[trial.kind].sizes.mitja);
    expect(trial.frames.length).toBeGreaterThan(50);
    trial.frames.forEach(([before,x,y,dt,expected],tick)=>{
      Object.assign(e,before);a.p.x=x;a.p.y=y;
      jumperAI(e,a,dt,true);
      const timer=e.state==='windup'||e.state==='recover'?e.timer:0;
      const actual=[e.state,timer,e.face,e.vx,e.vy,e.cool,e.ground,e.flying,e.y,e.jumpingAttack,jumperTouch(e)];
      expect(actual,'decision '+tick).toEqual(expected);
    });
  });
  for(const [i,row] of data.splits.entries())it('uses native split positions and stats '+i,()=>{
    const a=arena(row.blocked);
    const parent=new Enemy({...profiles.Slime.sizes[row.size],x:row.x,y:row.y});
    const additions=splitSlime(parent,a);
    expect(additions.map(e=>[e.x,e.y,e.w,e.h,e.spec.size,e.spec.split,e.vx,e.vy,e.cool,e.hp,e.spec.contact,e.face]))
      .toEqual(row.children);
    expect(new Set(additions.map(e=>e.spec.id)).size).toBe(additions.length);
    expect(additions.every(e=>!e.ground&&e.homeX===e.x&&e.homeY===e.y)).toBe(true);
  });
  it('uses the nearest local ceiling and refuses tight or obstructed galleries',()=>{
    const spider=()=>new Enemy({...profiles.Spider.sizes.mitja,x:392,y:284});
    const e=spider();
    expect(hangSpider(e,arena([[13,4,'#']]))).toBe(true);
    expect(e).toMatchObject({state:'hang',flying:true,anchorY:154,y:172,ground:false});
    expect(hangSpider(spider(),arena([[13,7,'#']]))).toBe(false);
    expect(hangSpider(spider(),arena([[12,2,'#']]))).toBe(false);
  });
  it('neither jumper starts a tell while both attack slots are occupied',()=>{
    const a=arena();
    for(const kind of ['Slime','Spider']){
      const e=new Enemy({...profiles[kind].sizes.mitja,cool:0});
      a.p.x=e.cx+50-a.p.w/2;a.p.y=e.y+e.h-a.p.h;
      jumperAI(e,a,1/60,false);
      expect(e.state).not.toBe('windup');
      jumperAI(e,a,1/60,true);
      expect(e.state).toBe('windup');
    }
  });
  it('a falling slime child is harmless until it launches an attack',()=>{
    const a=arena();
    const [e]=splitSlime(new Enemy({...profiles.Slime.sizes.gran,x:300,y:228}),a);
    expect(jumperTouch(e)).toBe(0);
    e.enter('air',0);
    expect(jumperTouch(e)).toBe(0);
    e.jumpingAttack=true;
    expect(jumperTouch(e)).toBeGreaterThan(0);
    e.stun=.1;
    expect(jumperTouch(e)).toBe(0);
  });
});

describe('Jumper arena integration',()=>{
  it('creates exactly two successive generations and defers them beyond the lethal attack',()=>{
    const a=new Arena({...f,actors:[profiles.Slime.sizes.gran]});
    for(const count of [1,2,4]){
      const group=a.enemies.filter(e=>!e.dead);
      expect(group.length).toBe(count);
      for(const e of group)a.hit(e,100,1,0);
      expect(a.enemies.every(e=>e.dead)).toBe(true);
      a.step(1/60,{held:new Set(),pressed:new Set()});
    }
    expect(a.enemies.every(e=>e.dead)).toBe(true);
  });
  it('a hanging spider drops under gravity and starts pursuit after the landing',()=>{
    const a=new Arena({...f,grid:data.grid,actors:[{...profiles.Spider.sizes.mitja,x:392,y:284}]});
    a.p.x=480-a.p.w/2;a.p.y=320-a.p.h;
    const e=a.enemies[0];
    expect(e.state).toBe('hang');
    const tick=()=>a.step(1/60,{held:new Set(),pressed:new Set()});
    tick();
    expect(e.state).toBe('drop');
    expect(e.vy).toBeGreaterThan(0);
    for(let i=0;i<60&&e.state==='drop';i++)tick();
    expect(e).toMatchObject({state:'chase',ground:true,flying:false,cool:.4});
    expect(e.recoverAt).toBe(e.time);
  });
});
