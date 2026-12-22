import type {Arena} from '../world/arena';
import type {Enemy} from './enemy';
import {plan} from './pursuit';

// Only these three members of pack_ai.GOBLINS survive the approved roster.
const classes = new Map([['archer','Archer'],['skeleton','Skeleton'],['minotaur','Minotaur']]);
const mobile = new Set(['idle','chase','return','drift']);
type Retreat = {
  mode:'heal'|'rally'; action:'retreat'|'heal'; away:number;
  hp:number; elapsed:number; healing:number; target?:Enemy;
};
type GroupState = {used:boolean; retreat?:Retreat; leader?:Enemy; until:number};
const records=new WeakMap<Enemy,GroupState>();
const sign=(v:number)=>v>=0?1:-1;
const distance=(e:Enemy,o:Enemy)=>Math.hypot(e.cx-o.cx,e.cy-o.cy);

function record(e:Enemy):GroupState{
  let state=records.get(e);
  if(!state){state={used:false,until:0};records.set(e,state)}
  return state;
}

function style(e:Enemy,name:string){
  let total=0;
  // Use the Python key spelling, including punctuation of tuple spawn ids.
  for(const char of e.spec.id+name)total+=char.codePointAt(0)!;
  return (['bold','heal','rally','heal'] as const)[total%4];
}

function eligible(e:Enemy,o:Enemy){
  return e!==o&&!o.spec.boss&&!o.dead&&classes.has(o.spec.sheet)&&mobile.has(o.state);
}

function begin(e:Enemy,a:Arena,name:string){
  const mode=style(e,name);
  if(mode==='bold')return;
  const state=record(e);
  state.used=true;
  e.cool=Math.max(e.cool,.5);
  const tactic:Retreat={mode,action:'retreat',away:-sign(a.p.cx-e.cx),elapsed:0,healing:0,hp:e.hp};
  if(mode==='rally'){
    for(const o of a.enemies){
      const gap=Math.abs(o.cx-e.cx);
      if(!eligible(e,o)||o.hp<=o.maxHp*.4||gap<=85||gap>=420||Math.abs(o.cy-e.cy)>=130)continue;
      if(!a.tiles.clear(e.cx,e.cy,o.cx,o.cy))continue;
      if(!tactic.target||distance(e,o)<distance(e,tactic.target))tactic.target=o;
    }
  }
  state.retreat=tactic;
  return state;
}

function finish(e:Enemy,state:GroupState){
  state.retreat=undefined;
  e.cool=Math.max(e.cool,.45);
}

function recruit(e:Enemy,a:Arena){
  const nearby=a.enemies.filter(o=>eligible(e,o)&&!records.get(o)?.retreat
    &&Math.abs(o.cx-e.cx)<=150&&Math.abs(o.cy-e.cy)<=75&&a.tiles.clear(e.cx,e.cy,o.cx,o.cy));
  nearby.sort((x,y)=>Math.abs(x.cx-e.cx)-Math.abs(y.cx-e.cx));
  for(const o of nearby.slice(0,2)){
    const state=record(o);
    state.leader=e;state.until=o.time+5;
    o.cool=Math.max(o.cool,.35);
  }
}

// pack_ai.go(..., force=True) may seek a leader or a safe retreat spot even
// without a visible player. It shares the normal navigation search budget.
function go(e:Enemy,a:Arena,x:number,y:number,speed:number,budget:{remaining:number}){
  const dx=x-e.cx,dy=y-e.cy,dir=sign(dx),p=e.pursuit;
  if(Math.abs(dx)<15&&Math.abs(dy)<30){e.vx=0;return true}
  const safe=a.tiles.safeStep(e,dir);
  if((Math.abs(dy)>36||(!safe&&Math.abs(dx)>40))&&e.ground&&p.jumpCd<=0&&e.time>=p.nextPath&&budget.remaining>0){
    p.nextPath=e.time+.42;budget.remaining--;
    const choice=plan(e,a.tiles,a.f,x,y);
    if(choice){
      const [vx,vy,drop]=choice;
      p.motion={vx,start:e.y+e.h,drop,air:false,elapsed:0};
      p.drop=drop;p.jumpCd=.85;
      e.vx=vx;e.vy=vy;e.ground=false;
      if(vx)e.face=sign(vx);
      return true;
    }
  }
  e.face=dir;e.vx=safe&&Math.abs(dx)>15?dir*speed:0;
  return true;
}

export function packIndicator(e:Enemy):'retreat'|'heal'|'rally'|null{
  const state=records.get(e);
  return state?.retreat?.action??(state?.leader?'rally':null);
}

/** Return true when the group tactic owns locomotion for this simulation step. */
export function social(e:Enemy,a:Arena,dt:number,sees:boolean,budget={remaining:3}):boolean{
  const name=classes.get(e.spec.sheet);
  if(!name||e.spec.boss||e.flying||e.dead)return false;
  let state=records.get(e);
  if(e.stun>0){
    if(state?.retreat?.action==='heal')finish(e,state);
    return false;
  }
  if(!mobile.has(e.state)||e.pursuit.motion)return false;
  e.pursuit.drop=false;
  if(!state?.used&&sees&&e.ground&&e.hp<=e.maxHp*.30){
    state=begin(e,a,name)??state;
  }
  if(!state)return false;
  const tactic=state.retreat;
  if(tactic){
    tactic.elapsed+=dt;
    if(tactic.elapsed>5){finish(e,state);return false}
    if(e.hp<tactic.hp-.01){
      if(tactic.action==='heal'){finish(e,state);return false}
      tactic.hp=e.hp;
    }
    const range=Math.hypot(a.p.cx-e.cx,a.p.cy-e.cy);
    if(tactic.action==='heal'){
      e.vx=0;
      if(range<110||!e.ground){finish(e,state);return false}
      tactic.healing+=dt;
      if(tactic.healing>=1.35){
        e.hp=Math.min(e.maxHp*.58,e.hp+e.maxHp*.28);
        finish(e,state);
      }
      return true;
    }
    const target=tactic.target;
    if(target&&!target.dead){
      if(Math.abs(target.cx-e.cx)<85&&Math.abs(target.cy-e.cy)<65&&a.tiles.clear(e.cx,e.cy,target.cx,target.cy)){
        recruit(e,a);state.until=e.time+5;finish(e,state);
        return true;
      }
      return go(e,a,target.cx,target.cy,145,budget);
    }
    if(tactic.mode==='heal'&&e.ground&&range>=(sees?165:110)){
      tactic.action='heal';tactic.healing=0;tactic.hp=e.hp;e.vx=0;
      return true;
    }
    if(sees)tactic.away=-sign(a.p.cx-e.cx);
    return go(e,a,e.cx+tactic.away*170,e.cy,150,budget);
  }
  const leader=state.leader;
  if(!leader)return false;
  if(leader.dead||e.time>=state.until||sees||!a.tiles.clear(e.cx,e.cy,leader.cx,leader.cy)){
    state.leader=undefined;return false;
  }
  if(Math.abs(leader.cx-e.cx)>70||Math.abs(leader.cy-e.cy)>40)return go(e,a,leader.cx,leader.cy,125,budget);
  e.vx=0;
  return true;
}
