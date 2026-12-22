import {readFileSync} from 'node:fs';
import {describe,expect,it} from 'vitest';
import type {Fixture} from '../src/core/types';
import {Arena} from '../src/world/arena';

const base=JSON.parse(readFileSync('phaser-audit/fixture.json','utf8')) as Fixture;
const dt=1/60;

function fight(kind:string){
  return new Arena({...base,actors:[base.bosses![kind]],guardianId:kind}).director!;
}

describe('Installed guardian attack selection',()=>{
  it('uses distance weights only outside the two strict thresholds',()=>{
    function first(kind:string,distance:number,draw:number){
      const b=fight(kind);
      b.a.p.x=b.e.cx-distance-b.a.p.w/2;
      b.random=()=>draw;
      b.idle=0;
      b.step(dt);
      return b.action;
    }
    // A close slam occupies half the distribution instead of one third.
    expect(first('GolemBoss',154,.4)).toBe('slam');
    expect(first('GolemBoss',155,.4)).toBe('throw');
    // Web and summon both receive extra weight at range.
    expect(first('SpiderQueen',200,.36)).toBe('pounce');
    expect(first('SpiderQueen',201,.36)).toBe('web');
    expect(first('SpiderQueen',201,.61)).toBe('summon');
  });

  it('excludes the previous two attacks and retains three decisions',()=>{
    const b=fight('GolemBoss');
    b.random=()=>0;
    const actions:string[]=[];
    for(let i=0;i<1200&&actions.length<5;i++){
      const before=b.script;
      b.step(dt);
      if(!before&&b.script)actions.push(b.action!);
    }
    expect(actions).toEqual(['slam','throw','punch','slam','throw']);
    expect(b.history).toEqual(actions.slice(-3));
  });

  it('alternates dragon families even when only one aerial move is available',()=>{
    const b=fight('DragonBoss');
    b.random=()=>0;
    const actions:string[]=[];
    for(let i=0;i<1300&&actions.length<5;i++){
      const before=b.script;
      b.step(dt);
      if(!before&&b.script)actions.push(b.action!);
    }
    expect(actions).toEqual(['leap','combo','leap','breath','leap']);
    expect(b.variant).toBe(true);
  });
});

describe('Guardian simulation clocks',()=>{
  it('keeps walking but reserves both arena pulses and the recovery before choosing',()=>{
    const b=fight('GolemBoss');
    b.e.hp=b.e.maxHp*.2;
    b.special.cool=b.idle=0;
    const start=b.e.x;
    b.step(dt);
    expect(b.special.warning).toBe(1.16);
    expect(b.e.x).toBeLessThan(start);
    let chained=false,recovered=false;
    for(let i=0;i<320&&b.special.busy;i++){
      b.step(dt);
      if(b.special.chain)chained=true;
      if(b.special.rest>0)recovered=true;
      expect(b.script).toBeNull();
    }
    expect(chained&&recovered).toBe(true);
    expect(b.a.cues).toEqual(['trap_warning','trap_warning']);
    for(let i=0;i<15&&!b.script;i++)b.step(dt);
    expect(b.script).not.toBeNull();
  });

  it('uses local time for the script and world time for the arena pattern',()=>{
    const b=fight('BlackKnight');
    b.e.hp=b.e.maxHp/2;
    b.e.slow=1;
    b.begin('combo');
    const before=b.time;
    for(let i=0;i<31;i++)b.a.step(dt,{held:new Set(),pressed:new Set()});
    expect(b.special.cool).toBeCloseTo(4.5-31*dt);
    expect(b.time-before).toBeCloseTo(31*dt*.45);
    expect(b.tell).toBe(.5);
    expect(b.wait).toBeCloseTo(.5-30*dt*.45);
    expect(b.tele).toBe(b.wait);
    expect(b.block).toBe(false);
    expect(b.a.hazards).toHaveLength(0);
  });

  it('keeps gravity and arena bounds active during script waits',()=>{
    const b=fight('BlackKnight');
    b.begin('leap');
    for(let i=0;i<70&&!b.condition;i++)b.step(dt);
    expect(b.condition).not.toBeNull();
    expect(b.e.ground).toBe(false);
    const before=b.e.vy;
    b.e.x=0;
    b.step(dt);
    expect(b.e.x).toBe(4);
    expect(b.e.vy).toBeCloseTo(before+base.gravity*dt);
    for(let i=0;i<100&&!b.e.ground;i++)b.step(dt);
    expect(b.e.ground).toBe(true);
    expect(b.condition).not.toBeNull();
    expect(b.a.shots.some(s=>s.active)).toBe(false);
    b.step(dt);
    expect(b.condition).toBeNull();
    expect(b.a.shots.filter(s=>s.active&&s.kind==='wave')).toHaveLength(2);
  });

  it('interrupts a major attack at a phase boundary and preserves friendly shots',()=>{
    const b=fight('KingBoss');
    b.begin('aimed');
    for(let i=0;i<50&&!b.castUntil;i++)b.step(dt);
    expect(b.castUntil).toBeCloseTo(b.time+.38);
    expect(b.a.shots.filter(s=>s.active)).toHaveLength(3);
    const friendly=b.a.shot(200,100,30,0,1,0,false)!;
    b.hazard(()=>b.e,1,2,.75);
    b.e.hp=b.e.maxHp*.66;
    b.step(dt);
    expect(b.phase()).toBe(2);
    expect(b.phaseChange).toBeCloseTo(.95-dt);
    expect(b.script).toBeNull();
    expect(b.castUntil).toBe(0);
    expect(b.recoverUntil).toBe(0);
    expect(b.a.hazards).toHaveLength(0);
    expect(b.a.shots.filter(s=>s.active)).toEqual([friendly]);
    expect(b.a.cues.at(-1)).toBe('boss');
    for(let i=0;i<60&&b.phaseChange>0;i++)b.step(dt);
    expect(b.phaseChange).toBe(0);
    expect(b.idle).toBe(1);
    b.step(dt);
    expect(b.idle).toBeCloseTo(1-dt);
  });

  it('applies the recovery floor after the random rest multiplier',()=>{
    const b=fight('KingBoss');
    b.e.hp=b.e.maxHp*.33;
    b.visualPhase=b.phase();
    b.random=()=>0;
    b.begin('orbs');
    for(let i=0;i<200&&b.script;i++)b.step(dt);
    expect(b.script).toBeNull();
    expect(b.phase()).toBe(3);
    expect(b.auto).toBe(true);
    expect(b.idle).toBe(.85);
    expect(b.recoverUntil).toBeCloseTo(b.time+.32);
  });
});
