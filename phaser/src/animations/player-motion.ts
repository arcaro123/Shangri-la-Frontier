import {airStepDuration} from './air-step';

export interface VisualPlayer {
 x:number; vx:number; vy:number; face:number; ground:boolean; hp:number;
 roll:number; stun:number; attack:unknown; time:number; hitWall?:number;
}
export interface MotionSnapshot {x:number;ground:boolean;vx:number;face:number;running:boolean}
export type MotionFrame={role:'run'|'idle'|'jump'|'hurt';index:number};
export type RollGhost={x:number;y:number;face:number;index:number;life:number};
export const ROLL_GHOST_LIFE=.22;
export const rollGhostAlpha=(life:number)=>Math.floor(125*Math.max(0,Math.min(1,life/ROLL_GHOST_LIFE)))/255;
export class PlayerVisualMotion {
 readonly ghosts:RollGhost[]=[];
 recordRoll(x:number,y:number,face:number,remaining:number){
  this.ghosts.push({x,y,face,index:Math.min(12,Math.max(0,Math.floor((1-remaining/.34)*13))),life:ROLL_GHOST_LIFE});
  if(this.ghosts.length>16)this.ghosts.shift();
 }
 ageGhosts(dt:number){for(let i=this.ghosts.length-1;i>=0;i--){this.ghosts[i].life-=dt;if(this.ghosts[i].life<=0)this.ghosts.splice(i,1)}}
 jump=0;airStep=0;land=0;landDuration=.18;hurt=0;stride:number|null=null;wallIdle=false;transition=0;mode:'turn'|'stop'|null=null;
 private strideWorldX:number|null=null;
 private strideBefore:number|null=null;
 renderStride(alpha=1){
  const a=this.strideBefore,b=this.stride;
  return alpha>=1||a===null||b===null||b<a||b-a>.33?b:a+(b-a)*Math.max(0,Math.min(1,alpha));
 }
 private running(p:VisualPlayer){return p.ground&&Math.abs(p.vx)>30&&p.hp>0&&!p.attack&&p.roll<=0&&p.stun<=0&&this.hurt<=0}
 launch(inAir:boolean){this.jump=.16;this.airStep=inAir?airStepDuration:0}
 before(p:VisualPlayer,dt:number):MotionSnapshot {
  this.strideBefore=this.stride;
  const old={x:p.x,ground:p.ground,vx:p.vx,face:p.face,running:this.running(p)};
  this.jump=Math.max(0,this.jump-dt);this.airStep=Math.max(0,this.airStep-dt);this.land=Math.max(0,this.land-dt);this.hurt=Math.max(0,this.hurt-dt);
  return old;
 }
 after(p:VisualPlayer,old:MotionSnapshot,dt:number,vyBefore:number,worldOriginX=0){
  if(p.ground||p.hp<=0||p.roll>0||p.stun>0)this.airStep=0;
  if(!old.ground&&p.ground&&p.vy===0){this.land=vyBefore>300?.18:.10;this.landDuration=this.land}
  this.wallIdle=false;
  const distance=Math.abs(p.x-old.x);
  if(!this.running(p)){this.stride=null;this.strideWorldX=null}
  else if(distance<.02&&p.hitWall){this.stride=null;this.strideWorldX=null;this.wallIdle=true}
  else if(!old.running||this.stride===null||distance>80){this.stride=0;this.strideWorldX=worldOriginX+p.x}
  else{
   // Native movement is integrated in absolute world coordinates. Retain
   // that coordinate precision in the cosmetic stride clock even when the
   // prototype's collision grid is translated to a camera-local origin.
   const previous=this.strideWorldX??(worldOriginX+old.x);
   const next=previous+(p.x-old.x);
   this.stride+=Math.abs(next-previous)/250;
   this.strideWorldX=next;
  }
  this.transition=Math.max(0,this.transition-dt);
  if(!p.ground||!old.ground||p.hp<=0||p.attack||p.roll>0||p.stun>0||this.hurt>0||this.land>0){this.transition=0;return}
  if(Math.abs(old.vx)>55&&old.face!==p.face){this.mode='turn';this.transition=.085;this.stride=0;this.strideWorldX=worldOriginX+p.x}
  else if(Math.abs(old.vx)>30&&Math.abs(p.vx)<=30){this.mode='stop';this.transition=.10}
  else if(Math.abs(p.vx)>30&&this.mode==='stop')this.transition=0;
 }
 sample(p:VisualPlayer,clips:Record<string,number>,alpha=1):MotionFrame {
  if(!p.ground){const i=this.jump>0&&p.vy<0?3+Math.floor((1-Math.min(1,this.jump/.16))*3):p.vy<0?6+Math.floor(Math.max(0,1-Math.abs(p.vy)/400)*2):8+Math.floor(Math.min(1,p.vy/600)*4);return {role:'jump',index:Math.min(clips.jump-1,i)}}
  if(this.land>0&&!(Math.abs(p.vx)>30&&this.land/this.landDuration<.48)){return {role:'jump',index:Math.min(clips.jump-1,Math.max(0,Math.floor(Math.min(1,this.land/this.landDuration)*3-.0001)))}}
  if(!this.wallIdle){
   if(this.transition>0&&this.mode){const i=this.transition>(this.mode==='turn'?.085:.10)*.45?11:this.mode==='turn'?1:12;return {role:'run',index:Math.min(clips.run-1,i)}}
   if(Math.abs(p.vx)>30)return {role:'run',index:Math.min(clips.run-1,1+Math.floor(Math.max(0,this.renderStride(alpha)??p.time)*24)%10)};
  }
  if(clips.idle!==9)return {role:'idle',index:Math.floor(p.time*8)%clips.idle};
  const blink=p.time%3.8,loop=[0,1,2,5,6,7,8];
  return {role:'idle',index:blink>=3.52&&blink<3.76?(blink>=3.58&&blink<3.70?4:3):loop[Math.floor(p.time*8)%loop.length]};
 }
}
