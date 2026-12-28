import {readFileSync} from 'node:fs';
import {describe,it,expect,vi} from 'vitest';
import {Arena} from '../src/world/arena';
import {createAttack} from '../src/combat/attack';
import {explode,fireBomb,fireBurstLifetime,fireWeapon,shoot,stepProjectiles} from '../src/combat/projectiles';
import type {Fixture,Weapon} from '../src/core/types';

const fixture=JSON.parse(readFileSync('phaser-audit/fixture.json','utf8')) as Fixture;
const dt=1/60;

// Use the actual arena with stationary targets. Isolate flight from simultaneous AI movement.
function field(...centres:number[]){
  const a=new Arena({...fixture,grid:[...fixture.grid]});
  a.enemies.splice(centres.length);
  centres.forEach((cx,i)=>Object.assign(a.enemies[i],{x:cx-6,y:250,w:12,h:20,hp:200,maxHp:200}));
  return a;
}
function fire(a:Arena,id:string,changes:Partial<Weapon>={}){
  const w={...fixture.weapons[id],...changes};
  fireWeapon(a,createAttack(w,0,a.p.face),w.dmg);
}

describe('Weapon projectiles and contacts',()=>{
  it.each(['ballesta','arc_llarg'])('%s samples the full path and damages each target once per flight',id=>{
    const a=field(230,260,316);
    fire(a,id);
    stepProjectiles(a,.115);
    expect(a.shots[0].active).toBe(true);
    expect(a.contacts).toEqual(3);
    for(const e of a.enemies)expect(e.hp).toBeCloseTo(200-fixture.weapons[id].dmg);
    stepProjectiles(a,dt);
    expect(a.contacts).toEqual(3);
  });
  it('lets a rejected contact retry next tick, never twice in one tick',()=>{
    const a=field(232);
    const hit=vi.spyOn(a,'hit').mockReturnValueOnce(false);
    fire(a,'arc');
    stepProjectiles(a,dt);
    expect(hit).toHaveBeenCalledTimes(1);
    expect(a.shots[0].active).toBe(true);
    stepProjectiles(a,dt);
    expect(hit).toHaveBeenCalledTimes(2);
    expect(a.contacts).toBe(1);
    expect(a.shots[0].active).toBe(false);
  });
  it('resets gravity, explosion, piercing and contact history on reuse',()=>{
    const a=field(226);
    fire(a,'ballesta');
    stepProjectiles(a,dt);
    const reused=a.shots[0];
    reused.active=false;
    const bomb=fireBomb(a,'gel',2)!;
    expect(bomb).toBe(reused);
    expect(bomb.hits.size).toBe(0);
    expect(bomb.pierce).toBe(false);
    bomb.active=false;
    fire(a,'bacul_foc');
    expect(reused.explode).toBe(210);
    reused.active=false;
    fire(a,'arc');
    expect(reused).toMatchObject({kind:'arrow',grav:0,skill:undefined,wid:'arc',explode:0,pierce:false});
    stepProjectiles(a,dt);
    expect(a.contacts).toBe(2);
  });
  it('uses the knife spread limits and isolates them from boss randomness',()=>{
    const trial=()=>{
      const a=field(),seed=a.ogre.seed;
      for(let i=0;i<5;i++)fire(a,'daga_llancadissa');
      expect(a.ogre.seed).toBe(seed);
      expect(a.shots.filter(s=>s.active).every(s=>s.kind==='dagger'&&s.w===12&&s.h===6)).toBe(true);
      return a.shots.filter(s=>s.active).map(s=>[s.y-a.p.cy+6,s.vy]);
    };
    const spread=trial();
    expect(spread).toEqual(trial());
    expect(new Set(spread.map(([y])=>y)).size).toBe(5);
    for(const [dy,vy] of spread){
      expect(Math.abs(dy)).toBeLessThanOrEqual(3);
      expect(Math.abs(vy)).toBeLessThanOrEqual(40);
    }
  });
  it('applies the second crossbow contact bonus only on the primary bolt',()=>{
    const a=field(240,270,300);
    fire(a,'ballesta',{arts:['fan'],signature:'ballesta'});
    const [main,left,right]=a.shots;
    const w=fixture.weapons.ballesta;
    expect(left.dmg).toBeCloseTo(.4*w.dmg);
    expect(left.vy).toBeCloseTo(-w.speed!*.19);
    expect(right.vy).toBeCloseTo(w.speed!*.19);
    expect(left.signature).toBeUndefined();
    expect(right.signature).toBeUndefined();
    left.active=right.active=false;
    stepProjectiles(a,.1);
    expect(main.hits.size).toBe(3);
    const losses=a.enemies.map(e=>200-e.hp);
    expect(losses[0]).toBe(w.dmg);
    expect(losses[1]).toBeCloseTo(w.dmg*1.12);
    expect(losses[2]).toBe(w.dmg);
  });
});

describe('Magic and explosives',()=>{
  it('applies ice slow and attributes poison ticks to the staff',()=>{
    const a=field(225);
    fire(a,'bacul_gel');stepProjectiles(a,dt);
    expect(a.enemies[0].slow).toBe(1.8);
    fire(a,'bacul_veri');stepProjectiles(a,dt);
    expect(a.enemies[0].poison).toBe(4);
    expect(a.enemies[0].poisonWeapon).toBe('bacul_veri');
    expect(a.contacts).toBe(2);
  });
  it('orders lightning by distance in front, ignores bones and caps the chain',()=>{
    const a=field(350,204,290,245);
    fire(a,'tom_llamps');
    expect(a.contacts).toBe(3);
    expect(a.enemies[0].hp).toBe(200);
    expect(a.bolts[0].points.at(-1)).toEqual({x:290,y:260});
    expect(a.shotsFired).toBe(0);
    a.enemies[1].enter('bones',.5);
    a.p.face=-1;
    fire(a,'tom_llamps');
    expect(a.contacts).toBe(3);
    expect(a.bolts[1].points.at(-1)?.x).toBeCloseTo(a.p.cx-fixture.weapons.tom_llamps.range!*.6);
    stepProjectiles(a,.23);
    expect(a.bolts).toHaveLength(0);
  });
  it('respects line of sight for chain lightning and area damage',()=>{
    const a=field(226,330);
    a.tiles.grid[8]='........#...........';
    fire(a,'tom_llamps');
    expect(a.contacts).toBe(1);
    explode(a,226,260,210,6);
    expect(a.contacts).toBe(2);
    expect(a.enemies[1].hp).toBe(200);
  });
  it('makes the Esfera de Foc hit harder without speeding up or enlarging its shot',()=>{
    const a=field(),w=fixture.weapons.bacul_foc;
    expect(w).toMatchObject({dmg:80,startup:1.65,recovery:.95,speed:260,ammo:[1,5.5]});
    fire(a,'bacul_foc');
    expect(a.shots[0]).toMatchObject({dmg:80,w:76,h:76,vx:260,explode:210});
  });
  it('explodes on contact without double damage and removes only hostile shots in range',()=>{
    const a=field(250,446,460);
    fire(a,'bacul_foc');
    const near=shoot(a,280,220,0,0,2,0,true)!;
    const far=shoot(a,500,220,0,0,2,0,true)!;
    const ally=shoot(a,280,220,0,0,2,0,false)!;
    stepProjectiles(a,dt);
    expect(a.blasts[0]).toMatchObject({kind:'giant_fire',radius:210});
    expect(a.contacts).toBe(2);
    expect(a.damageDealt).toBe(2*fixture.weapons.bacul_foc.dmg);
    expect(a.enemies[2].hp).toBe(200);
    expect([a.shots[0].active,near.active,far.active,ally.active]).toEqual([false,false,true,true]);
    expect(a.cues.filter(c=>c==='explode')).toHaveLength(1);
    stepProjectiles(a,.25);
    expect(a.blasts).toHaveLength(1);
    stepProjectiles(a,fireBurstLifetime);
    expect(a.blasts).toHaveLength(0);
    expect(a.contacts).toBe(2);
  });
  it('uses the giant fire front probe before the center crosses a wall',()=>{
    const a=field();
    a.tiles.grid[7]='........#...........';
    fire(a,'bacul_foc');
    stepProjectiles(a,dt);
    expect(a.blasts[0].x).toBeLessThan(256);
    expect(a.blasts[0].x+.35*76).toBeGreaterThan(256);
  });
  it.each([['gel',125,1.8],['granada',95,0]] as const)('integrates %s gravity and detonates at the fuse endpoint',(id,radius,slow)=>{
    const a=field(265);
    a.p.vx=100;
    const bomb=fireBomb(a,id,8)!;
    bomb.life=dt;
    stepProjectiles(a,dt);
    expect(a.blasts[0]).toMatchObject({kind:id,radius});
    expect(a.blasts[0].x).toBeCloseTo(a.p.cx+14+360*dt);
    expect(a.blasts[0].y).toBeCloseTo(a.p.cy-10+(-420+1500*dt)*dt);
    expect(a.enemies[0].slow).toBe(slow);
    expect(a.enemies[0].hp).toBe(192);
    stepProjectiles(a,.25);
    expect(a.blasts).toHaveLength(0);
    expect(a.contacts).toBe(1);
  });
});
