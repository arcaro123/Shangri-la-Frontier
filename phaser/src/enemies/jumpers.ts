import {fieldAttackStage,jumpLanding} from './attack-choice';
import {SPIDER_DROP_TELL} from './tells';
import {approach,clamp} from '../core/types';
import type {Tiles} from '../physics/tiles';
import type {Arena} from '../world/arena';
import {Enemy} from './enemy';
import {combatProfile} from './difficulty';

const sign=(n:number)=>n<0?-1:1;

// Native covered_tiles excludes a cell touched only along an edge. In particular
// the floor supporting a newly spawned child must never count as an obstruction.
function free(tiles:Tiles,x:number,y:number,w:number,h:number){
  const t=tiles.size;
  for(let row=Math.floor(y/t);row<Math.ceil((y+h)/t);row++){
    for(let col=Math.floor(x/t);col<Math.ceil((x+w)/t);col++){
      const c=tiles.tile(col,row);
      if(c==='#'||c==='S')return false;
    }
  }
  return true;
}

/** Game.spawn_all uses the local gallery ceiling. Keep the floor spawn when
 * the overhead passage isn't high enough or another tile obstructs the body. */
export function hangSpider(e:Enemy,a:Arena):boolean{
  if(e.spec.sheet!=='spider'||e.spec.boss||e.dead)return false;
  const tiles=a.tiles,t=tiles.size,tx=Math.floor(e.cx/t);
  const floor=e.y+e.h,ty=Math.floor(floor/t)-1;
  for(let row=ty;row>Math.max(0,ty-15);row--){
    if(tiles.tile(tx,row)!=='#')continue;
    const ceiling=(row+1)*t;
    if(floor-ceiling<=e.h+56||!free(tiles,e.x,ceiling+12,e.w,e.h))return false;
    e.anchorY=ceiling-6;
    e.prevY=e.y=ceiling+12;
    e.flying=true;e.ground=false;
    e.enter('hang',0);
    return true;
  }
  return false;
}

/** Return additions separately so insertion never changes the current attack's
 * target iteration. Large slimes split twice, medium ones only once. */
export function splitSlime(e:Enemy,a:Arena):Enemy[]{
  if(e.spec.sheet!=='slime'||e.spec.boss)return [];
  const size=e.spec.size==='gran'?'mitja':e.spec.size==='mitja'?'petit':null;
  if(!size)return [];
  const child=a.f.roster?.Slime?.children?.[size];
  if(!child)return [];
  const result:Enemy[]=[],{w,h}=child,y=e.y+e.h-h;
  for(const d of [-1,1]){
    for(const offset of [w*.55,w,0]){
      const cx=e.cx+d*offset,x=cx-w/2;
      if(!free(a.tiles,x,y,w,h))continue;
      const spawn=new Enemy({...combatProfile(a.f,child),id:e.spec.id+'/'+(d<0?'L':'R'),x,y,size,split:true,
        elite:false,face:1,ground:false,home:[cx,y+h/2],cool:1.2},a.f.seed);
      spawn.encounterBounds=e.encounterBounds;
      spawn.stayInEncounter(a.tiles);
      spawn.prevX=spawn.x;spawn.prevY=spawn.y;
      spawn.vx=d*120;spawn.vy=-200;
      result.push(spawn);
      break;
    }
  }
  return result;
}

export function jumperTouch(e:Enemy):number{
  if(e.dead||e.stun>0)return 0;
  if(e.spec.sheet==='spider'&&(e.state==='air'||e.state==='drop'))return e.spec.contact??0;
  if(e.spec.sheet==='slime'&&e.state==='air'&&e.jumpingAttack&&!e.ground)return e.spec.contact??0;
  return 0;
}

const jumpPlan=new WeakMap<Enemy,number>();
function slime(e:Enemy,a:Arena,dt:number,canStart:boolean){
  const stage=fieldAttackStage(e,a);
  if(e.state==='air'){
    if(e.ground||e.hitWall){
      e.jumpingAttack=false;e.vx=0;e.enter('recover',.40);
    }
    return;
  }
  e.jumpingAttack=false;
  e.vx=approach(e.vx,0,900*dt);
  if(e.state==='recover'){
    e.timer-=dt;
    if(e.timer<=0){e.enter('idle',0);e.cool=.75}
    return;
  }
  const p=a.p,dx=p.cx-e.cx;
  // Slime.ai rechecks geometric visibility at launch, retaining the side on
  // which it started the tell even if the player crossed behind it.
  const visible=Math.abs(dx)<340&&Math.abs(p.cy-e.cy)<115&&a.tiles.clear(e.cx,e.cy,p.cx,p.cy);
  if(e.state==='windup'){
    e.timer-=dt;
    if(e.timer<=0){
      if((stage<3?visible:jumpPlan.has(e))&&e.ground){
        e.enter('air',0);e.jumpingAttack=true;e.ground=false;
        e.vy=-480;e.vx=stage<3?e.face*clamp(Math.abs(dx)*1.5,100,260):jumpPlan.get(e)!;
        jumpPlan.delete(e);
      }else e.enter('recover',.25);
    }
    return;
  }
  if(e.ground){
    e.face=sign(dx);
    if(e.cool<=0&&visible&&canStart){
      if(stage>=3){
        const vx=e.face*clamp(Math.abs(dx)*1.68,100,260);
        if(e.blind>0||!jumpLanding(e,a,vx,-480)){e.cool=.15;return}
        jumpPlan.set(e,vx);
      }
      e.enter('windup',.55);
    }
  }
}

function spider(e:Enemy,a:Arena,dt:number,canStart:boolean,holdOverhead:boolean){
  const p=a.p,dx=p.cx-e.cx,dy=p.cy-e.cy,stage=fieldAttackStage(e,a);
  switch(e.state){
    case 'hang':
      e.vx=e.vy=0;
      e.y=e.anchorY+18+Math.sin(e.time*2)*2;
      if(Math.abs(dx)<150&&dy>0&&a.tiles.clear(e.cx,e.cy,p.cx,p.cy)){
        // Do not announce a second danger from the ceiling while a local
        // crystal is already mid-telegraph. Let a committed drop finish.
        if(holdOverhead&&e.timer<=0)break;
        // Hanging spiders need the same chance to react as ground attackers.
        // Leave the native reference recording untouched.
        if(a.enemyPolish){
          if(e.timer<=0){e.timer=SPIDER_DROP_TELL;break}
          e.timer-=dt;
          if(e.timer>0)break;
        }
        e.enter('drop',0);e.flying=false;
      }else e.timer=0;
      break;
    case 'drop':
      e.face=sign(dx);
      if(e.ground){e.enter('chase',0);e.cool=.4;e.recoverAt=e.time}
      break;
    case 'idle': // Ordinary knockback cancels a windup to idle.
      e.enter('chase',0);
      // fall through
    case 'chase':{
      if(a.enemyPolish&&e.time-e.recoverAt<.20){e.vx=0;break}
      const visible=e.blind<=0&&Math.abs(dx)<300&&Math.abs(dy)<125&&a.tiles.clear(e.cx,e.cy,p.cx,p.cy);
      if(visible){e.face=sign(dx);e.alert=3}
      e.vx=visible&&Math.abs(dx)>Math.max(52,e.w*.8)&&(!e.ground||a.tiles.safeStep(e,e.face))?e.face*125:0;
      if(e.cool<=0&&visible&&Math.abs(dx)<120&&Math.abs(dy)<80&&e.ground&&canStart){
        if(stage>=3){
          const vx=e.face*clamp(Math.abs(dx)/.35,145,290);
          if(!jumpLanding(e,a,vx,-330)){e.cool=.14;break}
          jumpPlan.set(e,vx);
        }
        e.enter('windup',.3);e.vx=0;
      }
      break;
    }
    case 'windup':
      e.vx=0;e.timer-=dt;
      if(e.timer<=0){e.enter('air',0);e.vy=-330;e.vx=stage<3?e.face*290:jumpPlan.get(e)??e.face*290;jumpPlan.delete(e)}
      break;
    case 'air':
      if(e.ground&&e.vy===0){e.enter('chase',0);e.cool=1.3;e.vx=0;e.recoverAt=e.time}
      break;
  }
}

export function jumperAI(e:Enemy,a:Arena,dt:number,canStart:boolean,holdOverhead=false):void{
  if(e.spec.sheet==='slime')slime(e,a,dt,canStart);
  else if(e.spec.sheet==='spider')spider(e,a,dt,canStart,holdOverhead);
}
