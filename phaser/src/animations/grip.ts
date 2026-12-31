import {airStepHands,airStepKey} from './air-step';
import type {Pose} from './poses';
import type {Fixture,Weapon} from '../core/types';
import type {Player} from '../player/player';
import {total,type Attack} from '../combat/attack';
import {wristAngle} from './player-attack-flow';
// Original pixel_enemies.py and player_attack_art.py measured hand coordinates.
const hands:Record<string,number[][]>={
 player_idle:[[81,81],[81,80],[81,79],[81,78],[81,77],[81,77],[81,79],[81,80],[81,81]],
 player_jump:[[81,81],[88,82],[88,83],[94,69],[99,53],[99,52],[100,51],[101,50],[102,51],[102,53],[103,55],[103,57],[104,59]],
 player_run:[[81,81],[69,70],[87,68],[96,57],[96,60],[88,67],[80,65],[88,67],[92,64],[88,67],[88,67],[86,72],[81,81]],
 player_light:[[81,81],[81,79],[79,78],[73,66],[23,55],[24,55],[91,75],[90,74],[89,73],[88,72],[87,72],[81,81],[81,81]],
 player_heavy:[[81,81],[17,53],[17,43],[91,75],[91,75],[90,74],[89,73],[88,72],[87,72],[86,71],[85,70],[84,69],[83,68]]
};
const anglesBySheet:Record<string,number[]>={
 player_light:[-65,-65,-65,-95,-145,-155,-30,10,30,40,55,-65,-65],
 player_heavy:[-65,-135,-155,5,25,40,50,45,35,20,0,-30,-65]
};
const rest:Record<string,number>={slash:-65,thrust:-75,whip:55,shoot:15,cast:-80,shield:0};
// sprites.weapon_blit caches rotations in 6-degree increments. Python rounds
// ties to even, which is visible on the heavy weapon's -135 degree windup.
function snapAngle(degrees:number){
 const steps=degrees/6,lo=Math.floor(steps);
 return (steps-lo===.5&&lo%2===0?lo:Math.round(steps))*6||0;
}
export function weaponGrip(pose:Pose,x:number,bottom:number,face:number,base:Weapon,a:Attack|null,fixed:boolean,animated=false,corrected=animated){
 const w=a?.weapon??base;
 if(w.id==='bacul_foc')return null; // staffless fire spell
 let hand:readonly number[]|undefined=pose.sheet===airStepKey?airStepHands[pose.index]:hands[pose.sheet]?.[pose.index];
 // Opening/closing cells are unarmed; the in-between slash cells already
 // include a painted blade. Do not lose the weapon on either bookend.
 if(corrected&&/^player_atac_(espasa|petita|katana)$/.test(pose.sheet)&&(pose.index===0||pose.index===12))
   hand=[81,81];
 if(pose.sheet==='player_atac_llanca'&&pose.index!==7)hand=pose.index<2?[75,75]:pose.index<7?[57,57]:pose.index<11?[89,62]:[81,75];
 if(pose.sheet==='player_atac_escut')hand=pose.index>=1&&pose.index<=6?[76,66]:[81,81];
 if(!hand)return null; // embedded sword/spear, roll, hurt, death
 let angle=rest[w.style],ox=0,oy=0;
 if(w.style==='shield'){ox=corrected?4:a?18:8;oy=corrected?2:4}
 else if(!corrected&&!a&&w.style==='shoot'&&fixed){ox=3;oy=-2}
 if(a&&!fixed&&!animated){
   const t=a.t,start=w.startup,active=w.active,end=w.recovery*(a.last?1.4:1);
   const stage=t<start?0:t<start+active?1:2;
   const q=Math.max(0,Math.min(1,stage===0?t/Math.max(.001,start):stage===1?(t-start)/Math.max(.001,active):(t-start-active)/Math.max(.001,end)));
   if((w.style==='thrust'||w.style==='whip')&&Math.floor(Math.min(.999,t/total(a))*6)<2)ox=-8;
   const angles=w.style==='thrust'?[-55,-12,0,-55]:w.style==='whip'?[45,-38,12,45]:
     w.proj==='bolt'?[-18,0,0,-18]:w.proj==='dagger'?[-70,-50,0,-70]:
     w.style==='cast'?[-80,-35,12,-80]:null;
   angle=angles?angles[stage]+(angles[stage+1]-angles[stage])*q:anglesBySheet[pose.sheet]?.[pose.index]??angle;
 }
 if(animated){
   const unarmedSwordCell=/^player_atac_(espasa|petita|katana)$/.test(pose.sheet);
   angle=unarmedSwordCell?wristAngle(w,null):wristAngle(w,a);
 }
 const scale=pose.scale,localX=(hand[0]-128*pose.anchor[0])*scale;
 return {x:x+face*(localX+ox),y:bottom+(hand[1]-128*pose.anchor[1])*scale+oy,angle:animated?(face<0?(fixed?-angle:180-angle):angle):fixed?0:snapAngle(face<0?180-angle:angle)};
}

/** Resolve the separate weapon layer after the authored body cell is known. */
/** The new atlas bow is gripped at the riser; legacy [32,32] is in the empty
 * space between the string and wood. Mirroring uses the actual same riser. */
export function heldWeaponOrigin(id:string,art:Fixture['weaponArt'][string],face:number){
 const [x,y]=id==='arc'||id==='arc_llarg'?[45,32]:art.grip;
 return [(face<0&&art.fixed?64-x:x)/64,(face<0&&!art.fixed?64-y:y)/64] as const;
}

export function weaponFrame(f:Fixture,p:Player,pose:Pose,x:number,bottom:number,animated=false,corrected=animated){
 const a=p.attack,id=a?.weapon.id??p.kit[p.lastSlot],art=f.weaponArt[id];
 const hidden=p.hp<=0||p.roll>0||p.stun>0||p.throwT>0&&!a;
 const grip=hidden?null:weaponGrip(pose,x,bottom,p.face,f.weapons[id],a,art.fixed,animated,corrected);
 const drawn=!!art.drawn&&!!a&&a.weapon.kind==='ranged'&&(corrected
   ?!a.fired&&a.t>=Math.min(.035,a.weapon.startup*.30)&&a.t<a.weapon.startup
   :a.t<a.weapon.startup+.03);
 return {id,art,grip,drawn};
}
