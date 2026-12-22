import {readFileSync} from 'node:fs';
import {describe,expect,it} from 'vitest';
import type {Action,Fixture,Input} from '../src/core/types';
import {stepProjectiles} from '../src/combat/projectiles';
import {Arena} from '../src/world/arena';

const fixture=JSON.parse(readFileSync('phaser-audit/fixture.json','utf8')) as Fixture;
const press=(...keys:Action[]):Input=>({pressed:new Set(keys),held:new Set(keys)});
function room(className='espadatxi'){
  const c=fixture.classes![className];
  return new Arena({...fixture,classInfo:c,kit:[...c.weapons!],
    player:{...fixture.player,hp:c.hp!,maxHp:c.hp!}});
}

describe('Native equipped skills',()=>{
  it('uses the two slots independently, on key edges, after the player changes facing',()=>{
    const a=room('alquimista'),p=a.p;
    p.face=-1;
    p.vx=-100;
    p.dmgLvl=2;
    p.tact=3;
    a.skills.input(press('skill1','skill2'),1/60);
    const [bomb,ice]=a.skills.bombs;
    expect(bomb).toMatchObject({skill:'granada',x:p.cx-14,y:p.cy-10,vx:-360,vy:-420,
      w:14,h:14,grav:1500,life:1.1});
    expect(bomb.dmg).toBeCloseTo(34*1.3*1.5*1.3);
    expect(ice.skill).toBe('gel');
    expect(ice.dmg).toBeCloseTo(14*1.3*1.5*1.3);
    expect(p.throwT).toBe(.24);
    expect(a.skills.cooldowns).toEqual([6*.55,9*.55]);
    a.skills.input(press('skill1','skill2'),.25);
    expect(a.cues).toEqual(['bomb','bomb']);
    a.skills.input({held:new Set(['skill1']),pressed:new Set()},3.25);
    expect(a.skills.bombs).toHaveLength(2);
    a.skills.input(press('skill1','skill2'),1/60);
    expect(a.skills.bombs).toHaveLength(3);
    expect(a.skills.bombs[2].skill).toBe('granada');
  });

  it('blocks new activations during a roll, stun or defeat, without resetting existing timers',()=>{
    const a=room();
    a.skills.cooldowns[0]=1;
    for(const state of [{roll:.1},{stun:.1},{hp:0}]){
      Object.assign(a.p,{roll:0,stun:0},state);
      a.skills.input(press('skill1','skill2'),.25);
    }
    expect(a.skills.cooldowns).toEqual([.25,0]);
    expect(a.skills.bombs).toHaveLength(0);
    expect(a.skills.traps).toHaveLength(0);
    expect(a.cues).toHaveLength(0);
  });

  it('launches through Arena.step and advances the projectile only once per tick',()=>{
    const a=room();
    a.enemies.forEach(e=>{e.x=500});
    const x=a.p.cx,y=a.p.cy;
    a.step(1/60,press('skill1'));
    const [bomb]=a.skills.bombs;
    expect(bomb.x).toBeCloseTo(x+14+330/60);
    expect(bomb.y).toBeCloseTo(y-10+(-420+1500/60)/60);
    expect(bomb.life).toBeCloseTo(1.1-1/60);
    expect(a.skills.cooldowns[0]).toBe(6);
  });

  it('gives the ice grenade a wider blast and a slow on detonation',()=>{
    for(const action of ['skill1','skill2'] as const){
      const a=room('alquimista'),e=a.enemies.find(enemy=>enemy.spec.sheet==='archer')!;
      e.hp=100;
      e.x=120+100-e.w/2;
      e.y=225-e.h/2;
      a.skills.input(press(action),1/60);
      // Detonate at the same spot, just outside the ordinary grenade's radius.
      Object.assign(a.skills.bombs[0],{x:100,y:225,vx:0,vy:0,life:0});
      stepProjectiles(a,1/60);
      expect(a.skills.bombs).toHaveLength(0);
      expect(e.hp).toBe(action==='skill1'?100:79);
      expect(e.slow).toBe(action==='skill1'?0:1.8);
      expect(a.cues).toContain('explode');
    }
  });

  it('restores 35% of maximum health, including the native capped-heal label',()=>{
    const a=room('curandero');
    a.p.hp=10;
    a.skills.input(press('skill1'),1/60);
    expect(a.p.hp).toBeCloseTo(41.5);
    expect(a.skills.cooldowns[0]).toBe(22);
    a.p.hp=89;
    a.skills.input(press('skill1'),22);
    expect(a.p.hp).toBe(90);
    expect(a.labels.at(-1)?.text).toBe('+31');
    expect(a.cues).toEqual(['heal','heal']);
  });

  it('replaces an existing barrier and absorbs damage after class resistance',()=>{
    const a=room('tanc');
    a.p.shield=10;
    a.skills.input(press('skill1'),1/60);
    expect([a.p.shield,a.p.shieldT,a.skills.cooldowns[0]]).toEqual([45,8,16]);
    expect(a.cues).toEqual(['spell']);
    a.p.damage(2,a.p.cx-50);
    expect(a.p.shield).toBeCloseTo(45-2*fixture.unit*.75);
    expect(a.p.hp).toBe(150);
  });

  it('applies smoke once to living targets strictly within range and clears aggro',()=>{
    const a=room('assassi'),[near,edge,dead,stronger]=a.enemies;
    near.alert=4;
    edge.x=a.p.cx+260-edge.w/2;
    edge.y=a.p.cy-edge.h/2;
    dead.enter('dead',1);
    stronger.slow=3;
    a.skills.input(press('skill1'),1/60);
    expect([near.blind,near.slow,near.alert]).toEqual([3.5,2.5,0]);
    expect([edge.blind,dead.blind,stronger.slow]).toEqual([0,0,3]);
    expect(a.skills.smoke).toMatchObject({x:a.p.cx,y:a.p.cy});
    edge.x-=1;
    a.skills.step(.1);
    expect(edge.blind).toBe(0);
    a.skills.step(1.8);
    expect(a.skills.smoke).toBeNull();
  });

  it('arms after 0.6 seconds and uses the first eligible ground target, up to three times',()=>{
    const a=room(),[first,second]=a.enemies;
    a.skills.input(press('skill2'),1/60);
    const [tr]=a.skills.traps;
    expect(tr).toMatchObject({x:a.p.cx+22,y:a.p.y+a.p.h,dmg:36,life:22,uses:3});
    for(const e of [first,second]){e.x=tr.x-e.w/2;e.y=tr.y-e.h;e.hp=200}
    a.skills.step(.6);
    expect(tr.uses).toBe(3);
    a.skills.step(.01);
    expect([first.hp,second.hp,tr.uses,tr.pop]).toEqual([164,200,2,.25]);
    a.skills.step(.75);
    expect([tr.uses,tr.pop]).toEqual([2,0]);
    a.skills.step(.06);
    a.skills.step(.8);
    expect([first.hp,second.hp]).toEqual([92,200]);
    expect(a.skills.traps).toHaveLength(0);
  });

  it('expires after 22 seconds without hitting airborne or out-of-range enemies',()=>{
    const a=room();
    a.skills.input(press('skill2'),1/60);
    const [tr]=a.skills.traps;
    for(const e of a.enemies){e.x=tr.x-e.w/2;e.y=tr.y-e.h}
    a.enemies[0].x+=24;
    a.enemies[1].y-=24;
    a.enemies[2].y+=11;
    expect(a.enemies[3].flying).toBe(true);
    a.skills.step(1);
    expect(tr.uses).toBe(3);
    a.skills.step(21);
    expect(a.skills.traps).toHaveLength(0);
    expect(a.contacts).toBe(0);
  });

  it('applies expedition multipliers once and refunds the longer cooldown first',()=>{
    const a=room('alquimista');
    Object.assign(a.skills.modifiers,{flux:2,ritme:1,flow:true,guildSkillRank:3});
    a.skills.input(press('skill1','skill2'),1/60);
    const mult=.55*.85*.95*.94;
    a.skills.refund(.5);
    expect(a.skills.cooldowns[0]).toBeCloseTo(6*mult);
    expect(a.skills.cooldowns[1]).toBeCloseTo(9*mult-.5);
    a.skills.refund(10,true);
    expect(a.skills.cooldowns).toEqual([0,0]);
  });
});
