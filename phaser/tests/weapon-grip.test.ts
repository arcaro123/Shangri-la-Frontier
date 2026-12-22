import {readFileSync} from 'node:fs';
import {describe,it,expect} from 'vitest';
import {weaponGrip} from '../src/animations/grip';
import {createAttack} from '../src/combat/attack';
import type {Fixture} from '../src/core/types';
import type {Pose} from '../src/animations/poses';
const f=JSON.parse(readFileSync('phaser-audit/fixture.json','utf8')) as Fixture;
const pose:Pose={sheet:'player_run',index:3,anchor:[53/128,110/128],scale:1};
describe('Original player weapon anchors',()=>{
 it('attaches weapons to the measured run hand, mirrored around the actor',()=>{
   const right=weaponGrip(pose,200,300,1,f.weapons.espasa,null,false)!;
   const left=weaponGrip(pose,200,300,-1,f.weapons.espasa,null,false)!;
   expect(right).toEqual({x:243,y:247,angle:-66});
   expect(left).toEqual({x:157,y:247,angle:246});
 });
 it('does not duplicate embedded authored weapons or display weapons on rolls',()=>{
   expect(weaponGrip({...pose,sheet:'player_atac_espasa'},200,300,1,f.weapons.espasa,null,false)).toBeNull();
   expect(weaponGrip({...pose,sheet:'player_atac_llanca',index:7},200,300,1,f.weapons.llanca,null,false)).toBeNull();
   expect(weaponGrip({...pose,sheet:'player_roll'},200,300,1,f.weapons.espasa,null,false)).toBeNull();
 });
 it('keeps the fixed bow unrotated and removes idle grip offsets while aiming',()=>{
   const w=f.weapons.arc,a=createAttack(w,0,1);
   const idle=weaponGrip(pose,200,300,1,w,null,true)!;
   const aiming=weaponGrip(pose,200,300,1,w,a,true)!;
   expect(idle.x-aiming.x).toBe(3);
   expect(idle.y-aiming.y).toBe(-2);
   expect(aiming.angle).toBe(0);
 });
});
