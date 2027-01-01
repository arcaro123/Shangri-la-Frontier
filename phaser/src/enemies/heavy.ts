import {approach,clamp,overlap,type Box} from '../core/types';
import {chooseOgreAttack,clearChargeLane,fieldAttackStage} from './attack-choice';
import type {Arena} from '../world/arena';
import type {Enemy} from './enemy';

/** The ordinary ogre inherits Golem.hit, in addition to the generic armour rule. */
export function heavyCrush(e:Enemy):number{
  return !e.spec.boss&&(e.spec.sheet==='golem'||e.spec.sheet==='ogre')?1.5:1;
}

export function heavyTouch(e:Enemy):number{
  return e.spec.sheet==='minotaur'&&e.state==='charge'?e.spec.dmg:0;
}

function strike(e:Enemy,a:Arena,box:Box,factor=1){
  const p=a.p;
  if(overlap(box,p.hurtbox())&&a.tiles.clear(e.cx,e.cy,p.cx,p.cy)){
    p.damage(e.spec.dmg*factor,e.cx);
  }
}

function golem(e:Enemy,a:Arena,dt:number,canStart:boolean){
  const stage=fieldAttackStage(e,a);
  switch(e.state){
    case 'idle':{
      const dx=a.p.cx-e.cx,dy=a.p.cy-e.cy;
      const sees=e.blind<=0&&Math.abs(dx)<420&&Math.abs(dy)<150&&a.tiles.clear(e.cx,e.cy,a.p.cx,a.p.cy);
      if(sees){e.face=dx<0?-1:1;e.alert=3}
      e.vx=sees&&Math.abs(dx)>Math.max(86,e.w)&&a.tiles.safeStep(e,e.face)?e.face*52:0;
      const floorDelta=a.p.y+a.p.h-(e.y+e.h);
      const lane=stage<2||e.ground&&floorDelta>=-53&&floorDelta<=22;
      if(sees&&lane&&Math.abs(dx)<110&&Math.abs(dy)<90&&e.cool<=0&&canStart){
        e.enter('windup',.9);
        e.vx=0;
      }
      break;
    }
    case 'windup':{
      e.vx=0;
      if((e.timer-=dt)>0)break;
      e.enter('slam',.35);
      a.cues.push('explode');
      const bottom=e.y+e.h;
      for(const d of [-1,1]){
        const wave=a.shot(e.cx+d*34,bottom-14,d*300,0,e.spec.dmg,160,true,38,26,1.5,'wave');
        if(wave)wave.color=[220,200,160];
      }
      strike(e,a,{x:e.cx-70,y:bottom-50,w:140,h:50});
      a.impact(e.cx,bottom);
      break;
    }
    case 'slam':
      if((e.timer-=dt)<=0)e.enter('recover',1);
      break;
    case 'recover':
      if((e.timer-=dt)<=0){e.enter('idle',0);e.cool=1.5}
      break;
  }
}

const ogreTargets=new WeakMap<Enemy,number>();
function ogre(e:Enemy,a:Arena,dt:number,canStart:boolean){
  const dx=a.p.cx-e.cx,distance=Math.abs(dx),bottom=e.y+e.h,stage=fieldAttackStage(e,a);
  switch(e.state){
    case 'idle':{
      const sees=(stage<2||e.blind<=0)&&distance<360&&Math.abs(a.p.cy-e.cy)<125&&a.tiles.clear(e.cx,e.cy,a.p.cx,a.p.cy);
      if(sees)e.face=dx<0?-1:1;
      e.vx=sees&&distance>83&&a.tiles.safeStep(e,e.face)?e.face*78:0;
      // The jump recharge only counts down while idle, including approaches.
      e.ogreJumpCooldown=Math.max(0,e.ogreJumpCooldown-dt);
      if(sees&&e.cool<=0&&e.ground&&canStart){
        if(stage>=2){
          const move=chooseOgreAttack(e,a,stage);
          if(!move){e.cool=.15;break}
          e.ogreAttack=move.kind;
          if(move.kind==='jump')ogreTargets.set(e,move.vx);
          else ogreTargets.delete(e);
        }else if(distance<=e.w/2+62)e.ogreAttack='swing';
        else if(distance>105&&distance<245&&e.ogreJumpCooldown<=0)e.ogreAttack='jump';
        else break;
        e.enter('windup',e.ogreAttack==='swing'?.40:.72);
        e.vx=0;
      }
      break;
    }
    case 'windup':{
      e.vx=0;
      if((e.timer-=dt)>0)break;
      if(e.ogreAttack==='swing'){
        e.enter('slam',.24);
        a.cues.push('heavy');
        const x=e.cx+e.face*e.w*.15-(e.face<0?64:0);
        strike(e,a,{x,y:bottom-78,w:64,h:78},.78);
      }else if(stage>=2?ogreTargets.has(e)&&e.ground:distance<280&&a.tiles.clear(e.cx,e.cy,a.p.cx,a.p.cy)){
        if(stage<2)e.face=dx<0?-1:1;
        e.ogreJumpCooldown=3;
        e.enter('leap',1.4);
        e.vx=stage>=2?ogreTargets.get(e)!:clamp(dx/.67,-280,280);
        ogreTargets.delete(e);
        e.vy=-640;e.ground=false;
        a.cues.push('heavy');
      }else e.enter('recover',.25);
      break;
    }
    case 'leap':
      e.timer-=dt;
      if(e.hitWall||e.timer<=0)e.vx=0;
      if(e.ground){
        e.enter('land_attack',.28);e.vx=0;
        a.cues.push('land');
        strike(e,a,{x:e.cx-e.w*.85,y:bottom-40,w:e.w*1.7,h:48});
        a.impact(e.cx,bottom);
      }
      break;
    case 'slam':case 'land_attack':
      e.vx=0;
      if((e.timer-=dt)<=0)e.enter('recover',e.state==='slam'?.42:.62);
      break;
    case 'recover':
      e.vx=0;
      if((e.timer-=dt)<=0){e.enter('idle',0);e.cool=.42}
      break;
  }
}

function minotaur(e:Enemy,a:Arena,dt:number,canStart:boolean){
  const stage=fieldAttackStage(e,a);
  switch(e.state){
    case 'idle':{
      if(e.hitWall||(e.ground&&!a.tiles.safeStep(e,e.patrolDir)))e.patrolDir*=-1;
      e.vx=e.patrolDir*40;e.face=e.patrolDir;
      const dx=a.p.cx-e.cx;
      const visible=(stage<2||e.blind<=0)&&Math.abs(dx)<420&&Math.abs(a.p.cy-e.cy)<70&&a.tiles.clear(e.cx,e.cy,a.p.cx,a.p.cy);
      const dir=dx<0?-1:1;
      if(e.cool<=0&&visible&&canStart&&(stage<2||e.ground&&clearChargeLane(e,a.p,a.tiles,dir))){
        e.face=dir;e.vx=0;
        e.enter('windup',.65);
      }else if(stage>=2&&visible){
        e.face=dir;
        e.vx=e.ground&&Math.abs(dx)>95&&a.tiles.safeStep(e,dir)?dir*64:0;
        // Limit blocked lane checks while skirting uncertain terrain.
        if(e.cool<=0)e.cool=.13;
      }
      break;
    }
    case 'windup':
      e.vx=0;
      if((e.timer-=dt)<=0){e.enter('charge',1.3);a.cues.push('heavy')}
      break;
    case 'charge':{
      e.vx=e.face*430;
      e.timer-=dt;
      // A wall hit exposes the minotaur. Only a drop ahead can stop a charge
      // safely, so do not substitute the stricter walking safeStep check.
      const x=e.cx+e.face*(e.w/2+8),size=a.tiles.size;
      const tile=a.tiles.tile(Math.floor(x/size),Math.floor((e.y+e.h+4)/size));
      if(e.hitWall){
        e.enter('dizzy',1.4);
        e.vx=-e.face*120;e.vy=-200;
        e.armor=false;e.vulnerability=2;
        a.impact(e.cx+e.face*20,e.cy);
      }else if(e.timer<=0||(e.ground&&tile!=='#'&&tile!=='=')){
        e.enter('recover',.5);e.vx=0;
      }
      break;
    }
    case 'dizzy':
      e.vx=approach(e.vx,0,600*dt);
      if((e.timer-=dt)<=0){
        e.enter('idle',0);e.cool=1.5;
        e.armor=true;e.vulnerability=1;
      }
      break;
    case 'recover':
      e.vx=0;
      if((e.timer-=dt)<=0){e.enter('idle',0);e.cool=1}
      break;
  }
}

/** Species decisions only. Enemy.step owns common clocks, steering and physics. */
export function heavyAI(e:Enemy,a:Arena,dt:number,canStart:boolean):void{
  switch(e.spec.sheet){
    case 'golem':return golem(e,a,dt,canStart);
    case 'ogre':return ogre(e,a,dt,canStart);
    case 'minotaur':return minotaur(e,a,dt,canStart);
  }
}
