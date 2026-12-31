import {readFileSync} from 'node:fs';
import {expect,it} from 'vitest';
import {createAttack,total} from '../src/combat/attack';
import type {Fixture} from '../src/core/types';
import {attackStance,PlayerAttackFlow,wristAngle} from '../src/animations/player-attack-flow';
import {heldWeaponOrigin,weaponFrame,weaponGrip} from '../src/animations/grip';
import {playerPose,type Pose} from '../src/animations/poses';
import {Arena} from '../src/world/arena';
import {addGuardianArms,guardianArms,guardianArt} from '../src/weapons/guardian-arms';
import {addStormNeedle,stormNeedleArt} from '../src/weapons/storm-needle';
import {starterHeldArt} from '../src/weapons/starter-held-art';

const fixture=JSON.parse(readFileSync('phaser-audit/fixture.json','utf8')) as Fixture;
const f=addGuardianArms(addStormNeedle(fixture));
const base:Pose={sheet:'player_run',index:3,anchor:[53/128,110/128],scale:1};

it('anchors both bow sizes to the wood of the riser rather than the empty air',()=>{
  for(const id of ['arc','arc_llarg']){
    const art=f.weaponArt[id],right=heldWeaponOrigin(id,art,1),left=heldWeaponOrigin(id,art,-1);
    expect(right).toEqual([45/64,.5]);expect(left).toEqual([19/64,.5]);
    const r=weaponGrip(base,200,300,1,f.weapons[id],null,true,true)!;
    const l=weaponGrip(base,200,300,-1,f.weapons[id],null,true,true)!;
    expect([r.x,r.y,r.angle,l.x,l.y,l.angle]).toEqual([243,247,-12,157,247,12]);
  }
});

it('links anticipation, strike and recovery with a continuous wrist and stance',()=>{
  for(const id of ['arc','espasa','estoc','maca','escut','daga_llancadissa']){
    const a=createAttack(f.weapons[id],0,1),w=a.weapon,times=[w.startup,w.startup+w.active,total(a)];
    for(const t of times){
      a.t=t-1e-6;const x=wristAngle(w,a),y=attackStance(a);
      a.t=t;const u=wristAngle(w,a),v=attackStance(a);
      expect(Math.abs(x-u)).toBeLessThan(.02);
      expect(Math.abs(y.angle-v.angle)+Math.abs(y.drop-v.drop)).toBeLessThan(.02);
    }
    expect(wristAngle(w,a)).toBe(wristAngle(w,null));
    expect(attackStance(a)).toEqual({angle:0,drop:0});
  }
  const motion=new PlayerAttackFlow(),a=createAttack(f.weapons.espasa,0,1);
  a.t=a.weapon.startup+a.weapon.active;
  const leaned=motion.sample(a,1/60);
  expect(leaned.angle).toBeGreaterThan(0);
  expect(motion.sample(null,1/60).angle).toBeGreaterThan(0);
  expect(motion.sample(a,1/60,true)).toEqual({angle:0,drop:0});
  expect(motion.orient('arc:1',178,1/60)).toBe(178);
  expect(motion.orient('arc:1',-178,1/60)).toBeGreaterThan(178);
  expect(motion.orient('arc:-1',-30,1/60)).toBe(-30);
});

it('keeps the sword visible through empty cells but never doubles a painted blade',()=>{
  for(const [id,clip] of [['espasa','espasa'],['katana','katana'],['daga','petita']]){
    const a=createAttack(f.weapons[id],0,1),pose={...base,sheet:'player_atac_'+clip};
    expect(weaponGrip({...pose,index:0},200,300,1,a.weapon,a,false,true)).not.toBeNull();
    expect(weaponGrip({...pose,index:12},200,300,1,a.weapon,a,false,false,true)).not.toBeNull();
    expect(weaponGrip({...pose,index:1},200,300,1,a.weapon,a,false,true)).toBeNull();
    expect(weaponGrip({...pose,index:8},200,300,1,a.weapon,a,false,true)).toBeNull();
  }
});

it('draws the bow after wind-up has begun and releases the string when shooting',()=>{
  const p=new Arena(f).p,a=createAttack(f.weapons.arc,0,1);
  p.attack=a;
  a.t=a.weapon.startup*.7;
  expect(weaponFrame(f,p,base,200,300,true).drawn).toBe(true);
  a.t=a.weapon.startup;a.fired=true;
  expect(weaponFrame(f,p,base,200,300,true).drawn).toBe(false);
});

it('keeps boss relics and the Storm Needle identifiable in hand rather than reusing a baked base-weapon sprite',()=>{
  const p=new Arena(f).p;
  for(const {id} of guardianArms){
    expect(decodeURIComponent(guardianArt('weapon_'+id)??'')).toContain('width="64"');
    expect(guardianArt('weapon_'+id)).not.toBe(guardianArt('hud-weapon_'+id));
  }
  for(const id of ['tall_ombra','dent_ogre','agulla_gebre','agulla_tempesta','corona_invertida']){
    p.attack=createAttack(f.weapons[id],0,1);
    const pose=playerPose(f,p,undefined,true);
    expect(pose.sheet).toBe(id==='corona_invertida'?'player_atac_escut':id==='agulla_tempesta'?'player_light':'player_heavy');
    expect(weaponFrame(f,p,pose,200,300,true).grip).not.toBeNull();
  }
  expect(decodeURIComponent(stormNeedleArt('weapon_agulla_tempesta')??'')).toContain('width="64"');
});

it('keeps new starter silhouettes gripped through their attack instead of reverting to a baked sprite',()=>{
  const p=new Arena(f).p;
  for(const id of ['espasa','daga','daga_llancadissa','arc']){
    expect(starterHeldArt(id)).toContain('data:image/svg+xml');
    const a=createAttack(f.weapons[id],0,1);
    p.attack=a;
    for(const t of [0,a.weapon.startup,a.weapon.startup+a.weapon.active,total(a)-.001]){
      a.t=t;
      const pose=playerPose(f,p,undefined,true);
      expect(pose.sheet).toMatch(/^player_(heavy|light)$/);
      expect(weaponFrame(f,p,pose,200,300,true).grip).not.toBeNull();
    }
  }
  expect(starterHeldArt('arc',true)).not.toBe(starterHeldArt('arc'));
});

it('records material detail only for confirmed interactive contact without changing damage, loot or cues',()=>{
  const specimen={...f.actors[0],boss:false,sheet:'skeleton',hp:70,maxHp:70,vulnerability:1,armor:false};
  const reference=new Arena({...f,actors:[specimen]});
  const revised=new Arena({...f,actors:[specimen]});
  revised.enemyPolish=true;
  const shoot=(a:Arena)=>{
    const target=a.enemies[0];target.lastWeapon='espasa';
    expect(a.hit(target,7,1,80)).toBe(true);
    return {hp:target.hp,contacts:a.contacts,damage:a.damageDealt,cues:a.cues};
  };
  expect(revised.materialImpacts).toHaveLength(0);
  expect(shoot(revised)).toEqual(shoot(reference));
  expect(reference.materialImpacts).toHaveLength(0);
  expect(revised.materialImpacts).toHaveLength(1);
  expect(revised.materialImpacts[0]).toMatchObject({material:'bone',face:1,born:0});
  expect(revised.materialImpacts[0].x).toBeLessThan(revised.enemies[0].cx);
  const target=revised.enemies[0];target.lastWeapon=null;
  expect(revised.hit(target,4,1,80,[],undefined,true)).toBe(true);
  expect(revised.materialImpacts).toHaveLength(1);
});

it('uses a short cross-body cut for the dagger and a loaded overhead pose for the mace',()=>{
  const p=new Arena(f).p;
  for(const [id,sheet,index] of [['daga','player_light',6],['maca','player_heavy',3]] as const){
    const a=createAttack(f.weapons[id],0,1);p.attack=a;
    a.t=a.weapon.startup;
    const pose=playerPose(f,p,undefined,true);
    expect([pose.sheet,pose.index]).toEqual([sheet,index]);
    expect(weaponFrame(f,p,pose,200,300,true).grip).not.toBeNull();
  }
});
