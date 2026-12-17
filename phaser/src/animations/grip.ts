import type {Pose} from './poses';
import type {Weapon} from '../core/types';
import type {Attack} from '../combat/attack';
// Original pixel_enemies.py and player_attack_art.py measured hand coordinates.
const hands:Record<string,number[][]>={
 player_idle:[[81,81],[81,80],[81,79],[81,78],[81,77],[81,77],[81,79],[81,80],[81,81]],
 player_jump:[[81,81],[88,82],[88,83],[94,69],[99,53],[99,52],[100,51],[101,50],[102,51],[102,53],[103,55],[103,57],[104,59]],
 player_run:[[81,81],[69,70],[87,68],[96,57],[96,60],[88,67],[80,65],[88,67],[92,64],[88,67],[88,67],[86,72],[81,81]],
 player_light:[[81,81],[81,79],[79,78],[73,66],[23,55],[24,55],[91,75],[90,74],[89,73],[88,72],[87,72],[81,81],[81,81]],
 player_heavy:[[81,81],[17,53],[17,43],[91,75],[91,75],[90,74],[89,73],[88,72],[87,72],[86,71],[85,70],[84,69],[83,68]]
};
export function weaponGrip(pose:Pose,x:number,bottom:number,face:number,w:Weapon,a:Attack|null,fixed:boolean){
 let hand=hands[pose.sheet]?.[pose.index];
 if(pose.sheet==='player_atac_llanca'&&pose.index!==7)hand=pose.index<2?[75,75]:pose.index<7?[57,57]:pose.index<11?[89,62]:[81,75];
 if(pose.sheet==='player_atac_escut')hand=pose.index>=1&&pose.index<=6?[76,66]:[81,81];
 if(!hand)return null; // embedded sword/spear, roll, hurt, death
 let angle=w.style==='thrust'?-75:w.style==='shoot'?15:-65;
 let ox=!a&&w.style==='shoot'&&fixed?3:0,oy=!a&&w.style==='shoot'&&fixed?-2:0;
 if(a&&!fixed){
   const t=a.t,start=w.startup,active=w.active,end=w.recovery*(a.last?1.4:1);
   const stage=t<start?0:t<start+active?1:2;
   const q=Math.max(0,Math.min(1,stage===0?t/Math.max(.001,start):stage===1?(t-start)/Math.max(.001,active):(t-start-active)/Math.max(.001,end)));
   if(w.style==='thrust'&&Math.floor(Math.min(.999,(t/Math.max(.001,start+active+end)))*6)<2)ox=-8;
   const angles=w.style==='thrust'?[-55,-12,0,-55]:w.style==='whip'?[45,-38,12,45]:
     w.proj==='bolt'?[-18,0,0,-18]:w.proj==='dagger'?[-70,-50,0,-70]:
     w.style==='cast'?[-80,-35,12,-80]:[-65,-120,40,-65];
   angle=angles[stage]+(angles[stage+1]-angles[stage])*q;
 }
 const scale=pose.scale,localX=(hand[0]-128*pose.anchor[0])*scale;
 return {x:x+face*(localX+ox),y:bottom+(hand[1]-128*pose.anchor[1])*scale+oy,angle:fixed?0:Math.round((face<0?180-angle:angle)/6)*6};
}
