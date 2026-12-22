import {readFileSync} from 'node:fs';
import {describe,expect,it} from 'vitest';
import type {ActorSpec,Fixture} from '../src/core/types';
import {Enemy} from '../src/enemies/enemy';
import {Tiles} from '../src/physics/tiles';
import {Player} from '../src/player/player';

const f=JSON.parse(readFileSync('phaser-audit/fixture.json','utf8')) as Fixture;
const enemy=(sheet:string,overrides:Partial<ActorSpec>={})=>
  new Enemy({...f.actors.find(e=>e.sheet===sheet)!,...overrides});
const tiles=new Tiles(f.grid,f.tile);
const dt=1/60;

describe('Enemy.hit and Enemy.update in the assembled Pygame arena',()=>{
  it('applies crush only to armor and keeps the guardian immune to stun and knockback',()=>{
    const e=enemy('ogre');
    e.vx=60;
    e.hit(2,-1,125,['crush','slow','stun']);
    expect(e.hp).toBeCloseTo(517.2);
    expect([e.stun,e.stunGuard,e.vx,e.slow]).toEqual([0,0,60,1.8]);
    e.armor=false;e.vulnerability=1.6;
    e.hit(2,-1,125,['crush','stun']);
    expect(e.hp).toBeCloseTo(514);
    expect(e.stun).toBe(0);
  });

  it('matches the 60-step native snapshot with concurrent slow, stun, poison and blindness',()=>{
    const e=enemy('skeleton'),p=new Player(f,f.player),start=e.time;
    e.enter('windup',.5);
    e.hit(2,-1,125,['stun','poison','slow']);
    e.blind=3.5;e.cool=4;
    for(let i=0;i<60;i++)e.step(dt,p,f,tiles,()=>{},true);
    expect(e.state).toBe('windup');
    expect(e.timer).toBe(.5);
    expect(e.time-start).toBeCloseTo(.45,8);
    expect(e.hp).toBeCloseTo(28.85,8);
    expect(e.cool).toBeCloseTo(3.55,8);
    expect(e.poison).toBeCloseTo(3.55,8);
    expect(e.blind).toBeCloseTo(3.05,8);
    expect(e.stun).toBeCloseTo(.27,8);
    expect(e.slow).toBeCloseTo(.8,8);
    expect(e.stunGuard).toBeCloseTo(1.6,8);
  });

  it.each([{armor:true},{elite:true}])('shortens heavy stun on %o and protects against repeats',spec=>{
    const e=enemy('archer',spec);
    e.vx=60;
    e.hit(2,-1,125,['stun']);
    expect([e.stun,e.stunGuard,e.vx]).toEqual([.48,2.6,0]);
    e.stun=0;e.stunGuard=.2;
    e.hit(2,-1,125,['stun']);
    expect([e.stun,e.stunGuard,e.vx]).toEqual([0,.2,0]);
    expect(e.hp).toBe(16);
  });

  it('uses ordinary knockback for a trap and preserves the bat swoop on impact',()=>{
    const e=enemy('skeleton');
    e.enter('windup',.5);
    e.hit(2,-1,125,['trap']);
    expect([e.state,e.stun,e.stunGuard,e.vx,e.vy]).toEqual(['idle',.12,.48,-125,-100]);
    const bat=enemy('bat');
    bat.enter('attack',.6);
    bat.hit(2,-1,125,['slow']);
    expect([bat.state,bat.vy,bat.slow]).toEqual(['attack',0,1.8]);
  });

  it('refreshes poison without stacking, clips its final tick and bypasses skeleton revival',()=>{
    const e=enemy('skeleton');
    e.lastWeapon='bacul_veri';
    e.hit(1,1,100,['poison']);
    e.advanceEffects(.5);
    e.hit(1,1,100,['poison']);
    e.advanceEffects(4.5);
    expect(e.hp).toBeCloseTo(.5);
    expect(e.poison).toBe(0);
    e.hit(0,1,100,['poison']);
    e.lastWeapon='espasa';
    e.advanceEffects(.1);
    expect(e.dead).toBe(true);
    expect(e.revived).toBe(false);
    expect(e.lastWeapon).toBe('bacul_veri');
  });

  it('processes direct skeleton collapse before applying a new poison or stun',()=>{
    const e=enemy('skeleton');
    e.hit(e.hp,1,100,['poison','stun']);
    expect([e.state,e.hp,e.poison,e.stun]).toEqual(['bones',1,0,0]);
    expect(e.hit(1,1,100)).toBe(true);
    expect(e.dead).toBe(true);
    expect(e.hit(1,1,100)).toBe(false);
  });

  it('smoke clears alert and prevents a new shot but cannot cancel an existing windup',()=>{
    const e=enemy('archer',{x:120,y:220,ground:true,cool:0});
    const p=new Player(f,f.player);
    p.x=300;p.y=220;
    const floor=new Tiles(Array.from({length:12},(_,i)=>i===11?'#'.repeat(20):'.'.repeat(20)),32);
    let shots=0;
    const step=()=>e.step(dt,p,f,floor,()=>shots++,true);
    e.alert=3;e.applySmoke();
    expect([e.alert,e.blind,e.slow]).toEqual([0,3.5,2.5]);
    step();
    expect(e.state).toBe('idle');
    e.enter('windup',.005);
    step();
    expect(shots).toBe(1);
  });
});
