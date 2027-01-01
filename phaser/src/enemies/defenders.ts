import {fieldAttackStage} from './attack-choice';
import {fieldAim} from './field-tactics';
import {overlap} from '../core/types';
import type {Enemy} from './enemy';
import type {Arena} from '../world/arena';

type Memory={turn:number;cycle:number;used:boolean;target?:Enemy};
const memory=new WeakMap<Enemy,Memory>();

function traits(e:Enemy):Memory{
  let state=memory.get(e);
  if(!state){
    state={turn:0,cycle:0,used:false};
    memory.set(e,state);
  }
  return state;
}

function endChannel(e:Enemy){
  e.enter('idle',0);e.vx=0;e.cool=Math.max(e.cool,.85);
  traits(e).target=undefined;
}

/** Resolve Knight.hit before applying the ordinary vulnerability and crush multipliers.
 * A hit interrupts an exceptional mage immediately, including hits with no stun.
 */
export function guardDamage(e:Enemy,dmg:number,face:number,tags:readonly string[],a?:Arena){
  if(e.variant==='mage'&&e.state==='n3_channel')endChannel(e);
  if(e.spec.sheet!=='knight'||e.spec.boss||e.face!==-face||
    e.state==='windup'||e.state==='attack'||(e.variant==='knight'&&e.state==='recover'))return dmg;
  if(tags.includes('guard_break')){
    e.enter('stagger',.6);e.vx=0;
    a?.label(e.cx,e.y-16,'ESCUT TRENCAT','#ffdc78');
  }else if(!tags.includes('magic')&&!tags.includes('explosion')){
    a?.label(e.cx,e.y-16,'BLOQUEJAT','#c8d2e6');
    a?.cues.push('land');
    return dmg*.1;
  }
  return dmg;
}

// Acquiring a target is blind-sensitive. A cast already committed uses
// the original can_see test instead, including its narrower vertical range.
function visible(e:Enemy,a:Arena,rx:number,ry=120){
  return Math.abs(a.p.cx-e.cx)<rx&&Math.abs(a.p.cy-e.cy)<ry&&a.tiles.clear(e.cx,e.cy,a.p.cx,a.p.cy);
}

function knight(e:Enemy,a:Arena,dt:number,canStart:boolean){
  const m=traits(e),dx=a.p.cx-e.cx,dy=a.p.cy-e.cy,want=dx>=0?1:-1,stage=fieldAttackStage(e,a);
  if((e.state==='idle'||e.state==='stagger')&&e.face!==want){
    m.turn+=dt;
    // In later biomes it squares its shield to someone it can actually
    // see. It still has a readable turn delay and never retargets a swing.
    const facing=stage>=3&&e.blind<=0&&visible(e,a,160,82)?.48:.7;
    if(m.turn>facing){e.face=want;m.turn=0}
  }else m.turn=0;
  if(e.state==='idle'){
    const seen=e.blind<=0&&visible(e,a,340);
    if(seen)e.alert=3;
    e.vx=seen&&e.ground&&Math.abs(dx)>Math.max(64,e.w*.85)&&a.tiles.safeStep(e,e.face)?e.face*58:0;
    const elevation=a.p.y+a.p.h-(e.y+e.h);
    const reach=stage<3||elevation>-e.h*.75&&elevation<15;
    if(seen&&reach&&Math.abs(dx)<90&&Math.abs(dy)<60&&e.cool<=0&&want===e.face&&canStart){
      const tell=e.variant==='knight'?(++m.cycle%2?.88:.72):.62;
      e.enter('windup',tell);e.vx=0;
    }
  }else if(e.state==='windup'){
    e.vx=0;e.timer-=dt;
    if(e.timer<=0){e.enter('attack',.2);e.vx=e.face*140}
  }else if(e.state==='attack'){
    e.timer-=dt;
    const strike={x:e.cx+(e.face>0?0:-70),y:e.y+e.h*.24,w:70,h:e.h*.76};
    if((!a.enemyPolish||!e.struck)&&overlap(strike,a.p.hurtbox())&&a.tiles.clear(e.cx,e.cy,a.p.cx,a.p.cy)){
      const landed=a.p.damage(e.spec.dmg,e.cx);
      if(a.enemyPolish)e.struck=landed;
    }
    if(e.timer<=0){e.enter('recover',e.variant==='knight'?.9:.36);e.vx=0}
  }else if(e.state==='recover'||e.state==='stagger'){
    e.vx=0;e.timer-=dt;
    if(e.timer<=0){e.enter('idle',0);e.cool=.65}
  }
}

// Room.find_spot selects the nearest two-column ledge with three clear
// cells above it. The comparison to the player uses the returned left edge.
function teleport(e:Enemy,a:Arena,stage:number){
  const {tiles:t}=a,size=t.size,width=t.grid[0].length;
  const ty0=Math.floor(e.cy/size);
  const initial=Math.abs(e.cx-a.p.cx);
  let preferred:{x:number;y:number;score:number}|undefined;
  for(let i=0;i<8;i++){
    const x=e.cx+(e.random()<.5?-1:1)*(180+Math.floor(e.random()*201));
    const tx=Math.floor(x/size);
    if(x<=40||x>=width*size-40||tx<2||tx>width-3)continue;
    const left=(tx+1)*size-e.w/2;
    if(Math.abs(left-a.p.cx)<=110)continue;
    let best:number|undefined;
    for(let ty=Math.max(3,ty0-9);ty<Math.min(t.grid.length-2,ty0+9);ty++){
      if(best!==undefined&&Math.abs(ty-ty0)>=Math.abs(best-ty0))continue;
      const clear=(column:number)=>t.tile(column,ty)==='.'&&t.tile(column,ty-1)==='.'&&
        t.tile(column,ty-2)==='.'&&['#','='].includes(t.tile(column,ty+1));
      if(clear(tx)&&clear(tx+1))best=ty;
    }
    if(best===undefined)continue;
    const floor=(best+1)*size;
    if(stage>=3){
      const x=left+e.w/2,y=floor-e.h,feetDelta=Math.abs(floor-(a.p.y+a.p.h));
      const distance=Math.abs(x-a.p.cx),bounds=e.encounterBounds;
      if(distance<Math.max(145,initial+22)||distance>465||feetDelta>120||
        bounds&&(left<bounds.left||left+e.w>bounds.right||y<bounds.top||floor>bounds.floor)||
        !t.fits(e,left,y))continue;
      // Try to acquire an actual firing lane; spacing alone often puts the
      // mage on the opposite side of solid geometry. Stable ties preserve seed.
      const sight=t.clear(x,y+e.h/2,a.p.cx,a.p.cy);
      const score=(sight?185:0)-Math.abs(distance-242)*.43-feetDelta*.7;
      if(!preferred||score>preferred.score)preferred={x:left,y,score};
      continue;
    }
    a.impact(e.cx,e.cy);
    e.x=left;e.y=(best+1)*size-e.h;
    a.impact(e.cx,e.cy);
    return;
  }
  if(preferred){
    a.impact(e.cx,e.cy);
    e.x=e.prevX=preferred.x;e.y=e.prevY=preferred.y;
    a.impact(e.cx,e.cy);
  }
}

/** N3 healing is a single opportunity. Losing the ally spends that opportunity. */
function channel(e:Enemy,a:Arena,dt:number,canStart:boolean){
  const m=traits(e);
  if(e.state==='n3_channel'){
    const ally=m.target;
    if(e.stun>0||e.blind>0||!ally||ally.dead||!a.enemies.includes(ally)||
      Math.abs(ally.cx-e.cx)>180||Math.abs(ally.cy-e.cy)>110||!a.tiles.clear(e.cx,e.cy,ally.cx,ally.cy)){
      endChannel(e);
      return true;
    }
    e.vx=0;e.timer=Math.max(0,e.timer-dt);
    if(e.timer<=0){
      const heal=Math.min(ally.maxHp-ally.hp,ally.maxHp*.15);
      if(heal>0){
        ally.hp+=heal;
        a.label(ally.cx,ally.y-10,'+'+Math.round(heal),'#99dbb3');
        a.cues.push('pickup');
      }
      endChannel(e);
    }
    return true;
  }
  if(m.used||e.state!=='idle'||e.cool>0||!e.ground||e.blind>0||!canStart||
    !visible(e,a,340)||a.enemies.some(o=>o.spec.boss&&!o.dead))return false;
  let best:Enemy|undefined;
  for(const o of a.enemies){
    if(o===e||o.dead||o.spec.boss||o.hp<=0||o.hp>=o.maxHp*.72||
      Math.abs(o.cx-e.cx)>=170||Math.abs(o.cy-e.cy)>=100||!a.tiles.clear(e.cx,e.cy,o.cx,o.cy))continue;
    if(!best||o.hp/o.maxHp<best.hp/best.maxHp||
      (o.hp/o.maxHp===best.hp/best.maxHp&&Math.abs(o.cx-e.cx)<Math.abs(best.cx-e.cx)))best=o;
  }
  if(!best)return false;
  m.used=true;m.target=best;
  e.enter('n3_channel',.95);e.vx=0;e.face=best.cx>=e.cx?1:-1;
  a.cues.push('spell');
  return true;
}

const blinkAfter=new WeakMap<Enemy,number>();
function mage(e:Enemy,a:Arena,dt:number,canStart:boolean){
  if(e.variant==='mage'&&channel(e,a,dt,canStart))return;
  const dx=a.p.cx-e.cx,dy=a.p.cy-e.cy,stage=fieldAttackStage(e,a);
  if(e.state==='idle'){
    e.vx=0;
    if(e.blind<=0&&visible(e,a,520,220)){
      e.alert=3;e.face=dx>=0?1:-1;
      const closing=dx*a.p.vx<0;
      const threat=Math.abs(dx)<(closing?112:82)&&Math.abs(dy)<75;
      const blink=stage<3?Math.abs(dx)<120&&e.cool<1.6:threat&&e.cool<1.6&&e.time>=(blinkAfter.get(e)??0);
      if(blink){
        if(stage>=3)blinkAfter.set(e,e.time+3.1);
        e.enter('fade',.3);
      }
      else if(e.cool<=0&&canStart&&(stage<3||Math.abs(dy)<116)){e.enter('windup',.6);if(a.enemyPolish)fieldAim(e,a.p,a.tiles,Math.max(0,(a.f.enemyTactics??0)-1),.23)}
    }
  }else if(e.state==='windup'){
    e.vx=0;e.timer-=dt;
    if(a.enemyPolish)fieldAim(e,a.p,a.tiles,Math.max(0,(a.f.enemyTactics??0)-1),.23);else e.face=dx>=0?1:-1;
    if(e.timer>0)return;
    e.enter('idle',0);
    const aimX=a.enemyPolish?e.tx:a.p.cx,aimY=a.enemyPolish?e.ty:a.p.cy;
    if(a.enemyPolish?(Math.abs(aimX-e.cx)>=520||Math.abs(aimY-e.cy)>=120||!a.tiles.clear(e.cx,e.cy,aimX,aimY)):!visible(e,a,520)){e.cool=.8;return}
    const base=Math.atan2(aimY-e.cy-6,aimX-e.cx);
    a.cues.push('spell');
    for(let k=-1;k<=1;k++){
      const angle=base+k*.24;
      const orb=a.shot(e.cx+e.face*18,e.cy-8,Math.cos(angle)*250,Math.sin(angle)*250,
        e.spec.dmg,160,true,16,16,3,'magic');
      if(orb)orb.color=[180,110,255];
    }
    e.shotAt=e.time;e.shotFace=e.face;e.cool=2.4;
  }else if(e.state==='fade'){
    e.timer-=dt;e.alpha=Math.floor(255*Math.max(0,e.timer/.3));
    if(e.timer<=0){teleport(e,a,stage);e.enter('appear',.3)}
  }else if(e.state==='appear'){
    e.timer-=dt;e.alpha=Math.floor(255*(1-Math.max(0,e.timer/.3)));
    if(e.timer<=0){e.alpha=255;e.enter('idle',0);e.cool=1.2}
  }
}

export function defenderAI(e:Enemy,a:Arena,dt:number,canStart:boolean):void{
  if(e.spec.sheet==='knight')knight(e,a,dt,canStart);
  else if(e.spec.sheet==='mage')mage(e,a,dt,canStart);
}
