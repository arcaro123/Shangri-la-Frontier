import {readFileSync} from 'node:fs';
import {describe,expect,it} from 'vitest';
import {fromQuery,trainingMode} from '../src/classes/loadout';
import {Arena} from '../src/world/arena';
import {stepProjectiles} from '../src/combat/projectiles';
import type {Fixture} from '../src/core/types';

const base:Fixture=JSON.parse(readFileSync('phaser-audit/fixture.json','utf8'));
function room(mode:string,kit='j=espasa&k=arc'){
  return new Arena(fromQuery(base,new URLSearchParams('classe=mag&e=barrera&r=gel&'+kit+'&mode='+mode)));
}

describe('Training room equipment',()=>{
  it('passes class, abilities and equipment to one session without altering the source',()=>{
    const a=room('mastery');
    expect(a.p.hp).toBe(70);
    expect(a.f.classInfo.skills).toEqual(['barrera','gel']);
    expect(base.classes!.mag.skills).toEqual(['gel','fum']);
    expect(a.f.modifiers?.mastery?.espasa).toBe(24);
    expect(room('legend').f.modifiers?.gear).toEqual([{id:'espasa',q:4,mods:[]},{id:'arc',q:4,mods:[]}]);
    expect(room('paths').f.modifiers?.engravings?.paths).toContain('spring');
    expect(room('engraved').f.modifiers?.engravings?.arc).toContain('fan');
    expect(trainingMode(new URLSearchParams('mode=__proto__'))).toBe('base');
    expect(room('constructor').f.modifiers).toBeUndefined();
    expect(base.modifiers).toBeUndefined();
  });
  it('retains the original pair when an invalid skill is requested',()=>{
    const f=fromQuery(base,new URLSearchParams('classe=tanc&e=gel&r=constructor'));
    expect(f.classInfo.skills).toEqual(base.classes!.tanc.skills);
  });
  it('applies the legendary bonus only to the primary projectile and clears it on reuse',()=>{
    const a=room('legend','j=arc_llarg&k=arc');
    const p=a.p;
    p.step(1/60,{held:new Set(['attack']),pressed:new Set(['attack'])},a.tiles,()=>{});
    const attack=p.attack!;
    attack.t=attack.weapon.startup;
    a.attack(attack,0);
    const shot=a.shots[0];
    expect(shot.life).toBeCloseTo(1.44);
    expect(shot.source).toBe(attack);
    shot.active=false;
    const second=a.shot(1,1,1,0,10,0,true)!;
    expect(second).toBe(shot);
    expect(second.source).toBeUndefined();
    expect(second.spent.size).toBe(0);
  });
  it('credits kills and refunds only once, also when a poison tick is lethal',()=>{
    const a=new Arena({...base,modifiers:{engravings:{arc:['refund'],bacul_veri:['reap'],paths:['resolve']}}});
    const enemy=a.enemies.find(e=>e.spec.sheet==='archer')!;
    a.p.ammo.arc=5;
    a.skills.cooldowns[0]=4;
    a.skills.cooldowns[1]=.5;
    enemy.lastWeapon='arc';
    a.hit(enemy,1000,1,0);
    expect(a.p.ammo.arc).toBe(6);
    expect(a.skills.cooldowns).toEqual([3,0]);
    a.hit(enemy,1000,1,0);
    expect(a.p.ammo.arc).toBe(6);
    const bat=a.enemies.find(e=>e.spec.sheet==='bat')!;
    bat.hp=.05;bat.poison=1;bat.poisonWeapon='bacul_veri';
    a.p.hp=50;
    a.step(1/60,{held:new Set(),pressed:new Set()});
    expect(bat.dead).toBe(true);
    expect(a.p.hp).toBe(53);
    expect(a.skills.cooldowns[0]).toBeCloseTo(2-1/60);
    stepProjectiles(a,1/60);
    expect(a.p.hp).toBe(53);
  });
});

describe('Combat bonuses carried into an expedition',()=>{
  it('applies return gifts once, with tier scaling before class protection',()=>{
    const modifiers={surv:2,hearts:1,extraFlasks:1,ascension:{tier:2,returning:true,gifts:[0,1,1,2,3]}};
    const a=new Arena({...base,modifiers});
    expect(a.p.maxHp).toBe(144);
    expect(a.p.maxFlasks).toBe(3);
    a.skills.input({held:new Set(),pressed:new Set(['skill1'])},1/60);
    expect(a.skills.cooldowns[0]).toBeCloseTo(6*.8);
    a.p.damage(2,0);
    expect(a.p.hp).toBeCloseTo(144-2*1.18*1.15*.9*base.unit);
    const first=new Arena({...base,modifiers:{...modifiers,ascension:{...modifiers.ascension,returning:false}}});
    first.p.damage(2,0);
    expect(first.p.hp).toBeCloseTo(144-2*1.18*base.unit);
  });
  it('respects locked double jumps and gives the movement gift on return',()=>{
    const a=new Arena({...base,modifiers:{doubleJump:false,ascension:{tier:0,returning:true,gifts:[0]}}});
    a.p.step(1/60,{held:new Set(['dash']),pressed:new Set(['dash'])},a.tiles,()=>{});
    expect(a.p.airJump).toBe(0);
    expect(a.p.rollCd).toBeCloseTo(.55*.85);
  });
});
