import {readFileSync} from 'node:fs';
import {describe,it,expect} from 'vitest';
import {DT} from '../src/core/clock';
import type {Action,Fixture,Input} from '../src/core/types';
import {Player} from '../src/player/player';
import {Arena} from '../src/world/arena';
import {Tiles} from '../src/physics/tiles';

const fixture=JSON.parse(readFileSync('phaser-audit/fixture.json','utf8')) as Fixture;
const tiles=new Tiles(fixture.grid,fixture.tile);
const input=(...actions:Action[]):Input=>({held:new Set(actions),pressed:new Set(actions)});

function create(paths:string[],classId='espadatxi'){
  const cues:string[]=[];
  const f={...fixture,classInfo:fixture.classes![classId],modifiers:{engravings:{paths}}};
  const p=new Player(f,f.player,cue=>cues.push(cue));
  const step=(...actions:Action[])=>p.step(DT,input(...actions),tiles,()=>{});
  return {p,cues,step};
}

describe('Permanent paths in the combat arena',()=>{
  it('replays the native air spring and brace trace without consuming a jump',()=>{
    const {p,step,cues}=create(['stride','spring','brace']);
    for(let i=0;i<6;i++)step('right');
    expect(p.x).toBeCloseTo(199.63888888888687,7);
    expect(p.vx).toBeCloseTo(272.5);
    p.airJump=0;p.ground=false;
    step('spring','brace');
    expect(p.vy).toBeCloseTo(-458.3333333333333,7);
    expect(p.shield).toBe(24);
    expect(p.shieldT).toBeCloseTo(1.9833333333333334,7);
    expect([p.springCd,p.braceCd]).toEqual([5,12]);
    for(let i=0;i<9;i++)step('spring','brace');
    expect(p.y).toBeCloseTo(191.3611111111111,7);
    expect(p.airJump).toBe(0);
    expect(cues.filter(name=>name!=='step')).toEqual(['djump','spell']);
  });

  it('blocks locked, grounded or stunned abilities and still advances ward cooldown',()=>{
    const locked=create([]);
    locked.p.ground=false;locked.p.y-=16;
    locked.step('spring','brace');
    expect(locked.cues).toEqual([]);
    const {p,step,cues}=create(['spring','brace']);
    step('spring');
    expect(p.springCd).toBe(0);
    p.wardCd=5;p.stun=DT;p.ground=false;
    step('spring','brace');
    expect(p.wardCd).toBeCloseTo(5-DT);
    expect([p.shield,p.springCd,p.braceCd]).toEqual([0,0,0]);
    expect(cues).not.toContain('spell');
  });

  it('combines mail with class reduction before shield absorption and saves one lethal strike',()=>{
    const {p}=create(['mail','last_light'],'tanc');
    p.shield=1;
    p.damage(2,0);
    expect(p.hp).toBeCloseTo(150-(2*.75*.9*fixture.unit-1));
    expect(p.lastLightUsed).toBe(false);
    p.invuln=0;
    p.damage(1000,0);
    expect([p.hp,p.lastLightUsed]).toEqual([1,true]);
    p.invuln=0;
    p.damage(1000,0);
    expect(p.hp).toBe(0);
  });

  it('adds ten percentage points to the class flask fraction',()=>{
    const {p,step}=create(['herbs'],'curandero');
    p.hp=10;
    for(let i=0;i<36;i++)step('heal');
    expect(p.hp).toBeCloseTo(73);
    expect(p.flasks).toBe(2);
  });

  it('shares a six-second mastery guard lock while brace keeps its independent timer',()=>{
    const {p,step}=create(['brace']);
    p.guard(8);
    expect([p.shield,p.shieldT]).toEqual([8,2]);
    p.time=5.99;p.shield=0;
    p.guard(11);
    expect(p.shield).toBe(0);
    p.time=6;p.guard(6);
    expect(p.shield).toBe(6);
    step('brace');
    expect(p.shield).toBe(24);
    expect(p.braceCd).toBe(12);
    p.time=12;p.guard(8);
    expect(p.shield).toBe(24);
  });

  it('stores the last successful slot and applies the prepared lunge only to the attack',()=>{
    const f:Fixture={...fixture,kit:['llanca','arc'],modifiers:{
      engravings:{llanca:['lunge']},brut:2,tact:1,dmgLvl:3,
    }};
    const p=new Player(f,f.player);
    const step=(...actions:Action[])=>p.step(DT,input(...actions),tiles,()=>{});
    expect([p.brut,p.tact,p.dmgLvl]).toEqual([2,1,3]);
    step('attack');
    expect(p.attack?.switched).toBe(false);
    step();
    expect(p.vx).toBe(340);
    expect(f.weapons.llanca.lunge).not.toBe(340);
    for(let i=0;i<40;i++)step();
    p.ammo.arc=0;step('attack2');
    expect(p.attacks).toBe(1);
    for(let i=0;i<22;i++)step();
    step('attack');
    expect(p.attack?.switched).toBe(false);
    p.ammo.arc=1;
    for(let i=0;i<40;i++)step();
    step('attack2');
    expect(p.attack?.switched).toBe(true);
  });

  it('applies the clock relic on the cast tick and later cooldowns, without accelerating ammunition',()=>{
    const a=new Arena({...fixture,modifiers:{relics:['clock']}});
    a.p.ammo.arc=0;
    a.step(DT,input('skill1'));
    expect(a.skills.cooldowns[0]).toBeCloseTo(6-.15*DT,8);
    a.step(DT,input());
    expect(a.skills.cooldowns[0]).toBeCloseTo(6-1.3*DT,8);
    expect(a.p.ammo.arc).toBeCloseTo(2*DT/1.6,8);
  });
});
