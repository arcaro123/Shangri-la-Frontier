import {readFileSync} from 'node:fs';
import {describe,expect,it} from 'vitest';
import {Arena} from '../src/world/arena';
import {createAttack} from '../src/combat/attack';
import {prepareAttack} from '../src/combat/prepare';
import {stepProjectiles} from '../src/combat/projectiles';
import {afterMelee,meleeTarget,primaryContact,reflect} from '../src/combat/contacts';
import type {CombatModifiers,Fixture} from '../src/core/types';

const fixture:Fixture=JSON.parse(readFileSync('phaser-audit/fixture.json','utf8'));
function room(modifiers:CombatModifiers={}){
  const arena=new Arena({...fixture,modifiers});
  arena.p.rollCd=1;
  arena.skills.cooldowns[0]=6;
  arena.skills.cooldowns[1]=7;
  return arena;
}

function attack(id:string,combo=0){
  return createAttack({...fixture.weapons[id],signature:id,legend:id},combo,1);
}

describe('Combat contact effects',()=>{
  it('counts accepted targets across substeps and applies the axe refunds only once',()=>{
    const a=room(),axe=attack('destral');
    const base=axe.weapon.recovery;
    afterMelee(a,axe,1);
    afterMelee(a,axe,0);
    expect(axe.weapon.recovery).toBe(base);
    afterMelee(a,axe,1);
    afterMelee(a,axe,1);
    expect(axe.weapon.recovery).toBeCloseTo(base*.85);
    expect(a.p.rollCd).toBeCloseTo(.78);
    expect(fixture.weapons.destral.recovery).toBe(base);
  });
  it('respects native recovery floors and shared shield priority on a finisher',()=>{
    const a=room({ranks:{guarda:2,flux:1},mutations:['anchor'],guild:{effect:'guard',rank:3}});
    const sword=attack('espasa',2);
    const floor=fixture.weapons.espasa.recovery*fixture.rules!.floors.espasa;
    sword.weapon.recovery=floor*1.01;
    sword.activeMods=['guard_end'];
    afterMelee(a,sword,1);
    afterMelee(a,sword,2);
    expect(sword.weapon.recovery).toBeCloseTo(floor);
    expect(a.skills.cooldowns).toEqual([6,6.55]);
    expect(a.p.shield).toBe(10);
    expect(a.p.shieldT).toBe(2);
  });
  it('shares the six-second guard cooldown across equipment, mastery and parry',()=>{
    const a=room(),shield=attack('escut');
    reflect(a,shield);
    reflect(a,shield);
    expect(a.skills.cooldowns).toEqual([6,6]);
    expect(a.p.shield).toBe(6);
    a.p.time=5.99;
    meleeTarget(a,attack('gran'),a.ogre.e);
    expect(a.p.shield).toBe(6);
    a.p.time=6;
    const greatsword=attack('gran');
    meleeTarget(a,greatsword,a.ogre.e);
    afterMelee(a,greatsword,1);
    expect(a.p.shield).toBe(8); // The earlier mastery consumes the shared guard.
  });
  it('grants gear and airborne/switch returns once even with many targets',()=>{
    const a=room({mutations:['wind','balance'],guild:{effect:'switch',rank:2}});
    const blade=attack('katana',1);
    blade.air=blade.switched=blade.legendReady=true;
    blade.activeMods=['roll_air'];
    afterMelee(a,blade,2);
    afterMelee(a,blade,1);
    expect(a.p.rollCd).toBeCloseTo(1-.12-.1-.08-.08-.18);
  });
  it('keeps individual target checks independent of the cumulative hit count',()=>{
    const a=room(),e=a.enemies[2],whip=attack('fuet');
    e.x=a.p.cx+whip.weapon.reach[0]*.7-e.w/2-.01;
    meleeTarget(a,whip,e);
    expect(a.p.rollCd).toBe(1);
    e.x+=1;
    meleeTarget(a,whip,e);
    meleeTarget(a,whip,e);
    expect(a.p.rollCd).toBeCloseTo(.88);
    expect(e.slow).toBe(1.3);
    const mace=attack('maca');
    meleeTarget(a,mace,e);
    expect(a.skills.cooldowns).toEqual([6,7]);
    meleeTarget(a,mace,a.ogre.e);
    meleeTarget(a,mace,a.ogre.e);
    expect(a.skills.cooldowns).toEqual([6,6.45]);
    expect(mace.weapon.recovery).toBeCloseTo(fixture.weapons.maca.recovery*.88);
  });
  it('applies the scythe threshold on the third distinct hit and refunds both skills',()=>{
    const a=room(),scythe=attack('guadanya');
    afterMelee(a,scythe,2);
    expect(a.p.shield).toBe(0);
    afterMelee(a,scythe,1);
    afterMelee(a,scythe,1);
    expect(a.p.shield).toBe(6);
    expect(a.skills.cooldowns).toEqual([5.5,6.5]);
  });
  it('checks guild healing against the current HP and elapsed time',()=>{
    const a=room({guild:{effect:'healer',rank:3}});
    a.p.hp=30;
    afterMelee(a,attack('espasa',2),1);
    afterMelee(a,attack('espasa',2),1);
    expect(a.p.hp).toBe(33);
    a.p.time=8;
    afterMelee(a,attack('espasa',2),1);
    expect(a.p.hp).toBe(36);
  });
  it('applies the crossbow return before registering target two, with a cap',()=>{
    const a=room(),bolt=attack('ballesta'),s=a.shots[0];
    const max=a.p.ammoMax('ballesta');
    a.p.ammo.ballesta=max-.15;
    primaryContact(a,bolt,s,a.enemies[0]);
    expect(a.p.ammo.ballesta).toBeCloseTo(max-.15);
    s.hits.add(a.enemies[0]);
    primaryContact(a,bolt,s,a.enemies[1]);
    expect(a.p.ammo.ballesta).toBe(max);
    a.p.ammo.ballesta=0;
    s.hits.add(a.enemies[1]);
    primaryContact(a,bolt,s,a.enemies[2]);
    expect(a.p.ammo.ballesta).toBe(0);
  });
  it('uses the original airborne and switching state throughout a piercing flight',()=>{
    const a=room({mutations:['echo','wind','balance'],guild:{effect:'switch',rank:3}});
    const bow=attack('arc'),s=a.shots[0];
    bow.air=bow.switched=true;
    s.x=179;
    primaryContact(a,bow,s,a.enemies[0]);
    expect(a.p.rollCd).toBeCloseTo(1-.10-.08-.12);
    s.x=180;
    primaryContact(a,bow,s,a.enemies[1]);
    primaryContact(a,bow,s,a.enemies[2]);
    expect(a.p.rollCd).toBeCloseTo(1-.10-.08-.12-.18-.12);
  });
  it('renews elemental effects only for living minor targets',()=>{
    const a=room(),ice=attack('bacul_gel'),venom=attack('bacul_veri'),s=a.shots[0];
    const e=a.enemies[2];
    e.slow=a.ogre.e.slow=1.8;
    primaryContact(a,ice,s,a.ogre.e);
    expect(a.ogre.e.slow).toBe(1.8);
    expect(a.skills.cooldowns).toEqual([6,7]);
    primaryContact(a,ice,s,e);
    primaryContact(a,ice,s,e);
    expect(e.slow).toBe(3);
    expect(a.skills.cooldowns).toEqual([6,6.5]);
    e.slow=0;
    e.poison=4;
    primaryContact(a,venom,s,e);
    expect([e.slow,e.poison]).toEqual([.8,4.6]);
  });
});

describe('Prepared attacks in the arena',()=>{
  it('resolves a final sword strike and resets contact effects for the next swing',()=>{
    const a=room({mastery:{espasa:24},gear:[{id:'espasa',q:4,mods:[]}]});
    const e=a.enemies[2];
    a.enemies.splice(0,a.enemies.length,e);
    e.x=a.p.cx+30;e.y=a.p.y;e.hp=1000;
    for(let i=0;i<2;i++){
      const blade=prepareAttack(a.p,fixture.weapons.espasa,2,0,0);
      blade.t=blade.weapon.startup;
      a.attack(blade,0);
      a.attack(blade,blade.t);
      expect(blade.hits).toBe(1);
      expect(blade.weapon.recovery).toBeCloseTo(fixture.weapons.espasa.recovery*.88);
    }
    expect(a.contacts).toBe(2);
    expect(a.skills.cooldowns[1]).toBeCloseTo(6.10);
  });
  it('keeps legendary and mastery effects on the main bolt after the player changes weapons',()=>{
    const a=room({mastery:{ballesta:24},gear:[{id:'ballesta',q:4,mods:[]}],guild:{effect:'switch',rank:2}});
    a.p.kit=['ballesta','arc'];
    const bolt=prepareAttack(a.p,fixture.weapons.ballesta,0,0,1);
    a.enemies.splice(2);
    a.enemies.forEach((e,i)=>Object.assign(e,{x:236+40*i,y:250,w:12,h:20,hp:200,maxHp:200}));
    const cap=a.p.ammoMax('ballesta');
    bolt.t=bolt.weapon.startup;
    a.attack(bolt,0);
    a.p.attack=attack('arc');
    stepProjectiles(a,.1);
    expect(a.contacts).toBe(2);
    expect(a.p.rollCd).toBeCloseTo(.92);
    expect(a.p.ammo.ballesta).toBeCloseTo(cap-.75);
    expect(a.enemies[1].hp).toBeCloseTo(200-bolt.weapon.dmg*1.12);
  });
});
