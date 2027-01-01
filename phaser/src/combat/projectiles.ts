import {overlap, type Box, type Weapon} from '../core/types';
import type {Enemy} from '../enemies/enemy';
import type {Arena} from '../world/arena';
import {primaryContact} from './contacts';
import type {Attack} from './attack';
import {stormPierceLimit} from '../weapons/storm-needle';

export const fireBurstLifetime=.34;

export interface Shot extends Box {
  vx:number; vy:number; dmg:number; kb:number; life:number; hostile:boolean; active:boolean;
  kind:string; scenery?:boolean; bossFx?:'breath'|'spell'; wid?:string; color?:number[]; skill?:'gel'|'granada';
  grav:number; explode:number; pierce:boolean; tags:readonly string[];
  originX:number; originY:number; source?:Attack; spent:Set<string>; signature?:string;
  // Successful contacts last for the flight. A rejected hit can retry next tick.
  hits:Set<Enemy>; attempted:Set<Enemy>;
}

export function shotPool():Shot[]{
  return Array.from({length:64},()=>({
    x:0,y:0,w:16,h:8,vx:0,vy:0,dmg:0,kb:0,hostile:false,life:0,active:false,kind:'arrow',
    grav:0,explode:0,pierce:false,tags:[],originX:0,originY:0,spent:new Set<string>(),hits:new Set<Enemy>(),attempted:new Set<Enemy>()
  }));
}

export function shoot(a:Arena,x:number,y:number,vx:number,vy:number,dmg:number,kb:number,
                      hostile:boolean,w=16,h=8,life=1.2,kind='arrow'):Shot|undefined{
  const s=a.shots.find(shot=>!shot.active);
  if(!s)return;
  s.hits.clear();s.spent.clear();s.source=undefined;
  s.attempted.clear();
  Object.assign(s,{x,y,vx,vy,dmg,kb,hostile,w,h,life,kind,active:true,originX:x,originY:y,
    wid:undefined,scenery:undefined,bossFx:undefined,skill:undefined,signature:undefined,color:undefined,grav:0,explode:0,pierce:false,tags:[]});
  if(!hostile)a.shotsFired++;
  return s;
}

export function fireBomb(a:Arena,skill:'granada'|'gel',damage:number){
  const p=a.p;
  const s=shoot(a,p.cx+p.face*14,p.cy-10,p.face*330+p.vx*.3,-420,damage,160,false,14,14,1.1,'bomb');
  if(s){s.skill=skill;s.grav=1500}
  return s;
}

// A separate stream keeps knife dispersion independent of cosmetic effects and boss AI.
function randomStream(seed:number){
  return ()=>{
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    return seed/4294967296;
  };
}

function lightning(a:Arena,w:Weapon,face:number,damage:number){
  const p=a.p,range=w.range??270;
  // Native lightning selects by horizontal distance from the caster, not each hop.
  const targets=a.enemies.filter(e=>!e.dead&&e.state!=='bones'&&(e.cx-p.cx)*face>-10&&
    Math.abs(e.cx-p.cx)<range&&Math.abs(e.cy-p.cy)<140&&a.tiles.clear(p.cx,p.cy,e.cx,e.cy))
    .sort((l,r)=>Math.abs(l.cx-p.cx)-Math.abs(r.cx-p.cx)).slice(0,w.chain??3);
  const nodes=[{x:p.cx+face*26,y:p.cy-6}];
  for(const e of targets){
    e.lastWeapon=w.id;
    a.hit(e,damage,face,w.kb,['magic']);
    nodes.push({x:e.cx,y:e.cy});
  }
  if(!targets.length)nodes.push({x:p.cx+face*range*.6,y:p.cy-6});
  if(!targets.length){
    for(let d=26;d<=range*.6;d+=8){
      const x=p.cx+face*d,y=p.cy-6;
      if(a.hitStructure?.({x:x-5,y:y-5,w:10,h:10})||a.tiles.solid(x,y))break;
    }
  }
  const random=randomStream(a.f.seed^a.ticks);
  const points=[];
  for(let i=1;i<nodes.length;i++){
    const from=nodes[i-1],to=nodes[i];
    for(let n=0;n<7;n++)points.push({
      x:from.x+(to.x-from.x)*n/7+random()*12-6,
      y:from.y+(to.y-from.y)*n/7+random()*20-10
    });
  }
  points.push(nodes[nodes.length-1]);
  a.bolts.push({points,life:.22});
  a.cues.push('spell');
}

export function fireWeapon(a:Arena,attack:Attack,damage:number):void{
  const {face,weapon:w}=attack,p=a.p;
  const x=p.cx+face*26,y=p.cy-6,vx=face*(w.speed??780);
  let s:Shot|undefined;
  switch(w.proj){
    case 'lightning':
      lightning(a,w,face,damage);
      return;
    case 'guardian_ember':
      s=shoot(a,x,y,vx,0,damage,w.kb,false,24,19,.78,'giant_fire');
      break;
    case 'fire':
      s=shoot(a,p.cx+face*42,p.cy-14,vx,0,damage,w.kb,false,76,76,2.8,'giant_fire');
      break;
    case 'black_sun':
      s=shoot(a,p.cx+face*38,p.cy-15,vx,0,damage,w.kb,false,64,64,1.9,'black_sun');
      break;
    case 'storm_needle':
      s=shoot(a,x,y,vx,0,damage,w.kb,false,attack.charged?40:19,attack.charged?24:9,attack.charged?.66:.48,attack.charged?'storm_lance':'storm_needle');
      break;
    case 'ice':s=shoot(a,x,y,vx,0,damage,w.kb,false,18,12,1.2,'ice');break;
    case 'poison':s=shoot(a,x,y,vx,0,damage,w.kb,false,18,18,1.3,'veri');break;
    case 'bolt':s=shoot(a,x,y,vx,0,damage,w.kb,false,18,8,1.2,'quarrel');break;
    case 'dagger':{
      const random=randomStream(a.f.seed^Math.imul(a.shotsFired,0x9e3779b9));
      s=shoot(a,x,y+random()*6-3,vx,random()*80-40,damage,w.kb,false,12,6,.9,'dagger');
      break;
    }
    default:s=shoot(a,x,y,vx,0,damage,w.kb,false);
  }
  if(!s)return;
  s.wid=w.id;
  s.color=w.color;
  s.tags=w.proj==='poison'?[...w.tags,'poison']:w.proj==='ice'?[...w.tags,'slow']:w.tags;
  s.pierce=w.proj==='bolt'||w.tags.includes('pierce')||!!w.arts?.includes('pierce');
  if(w.proj==='fire')s.explode=210;
  if(w.proj==='guardian_ember')s.explode=75;
  if(w.proj==='black_sun')s.explode=198;
  if(w.arts?.includes('flare'))s.explode=w.proj==='fire'?245:106;
  if(w.arts?.includes('fan')){
    if(w.proj==='fire')s.dmg*=1.12;
    else for(const sign of [-1,1]){
      const copy=shoot(a,s.x,s.y,s.vx,s.vy+sign*Math.abs(vx)*.19,s.dmg*.4,s.kb,false,s.w,s.h,s.life,s.kind);
      if(copy)Object.assign(copy,{wid:s.wid,color:s.color,tags:s.tags,pierce:s.pierce,explode:s.explode});
    }
  }
  // Native mastery affects the primary shot only, after engraving copies spawn.
  s.source=attack;
  s.signature=w.signature;
  if(s.signature==='arc_llarg')s.life+=.18;
  if(s.signature==='bacul_foc')s.explode=Math.round(s.explode*1.08);
  if(w.legend==='bacul_foc')s.explode=Math.round(s.explode*1.15);
  if(w.legend==='arc_llarg')s.life+=.24;
}

export function explode(a:Arena,x:number,y:number,radius:number,damage:number,
                        tags:readonly string[]=['explosion'],wid?:string,kind='granada'):void{
  for(const e of a.enemies){
    if(e.dead||Math.hypot(e.cx-x,e.cy-y)>=radius+e.w/2||!a.tiles.clear(x,y,e.cx,e.cy))continue;
    e.lastWeapon=wid??null;
    a.hit(e,damage,e.cx>=x?1:-1,300,tags);
  }
  if(a.hitStructure){
    const reach=radius*.70;
    a.hitStructure({x:x-reach,y:y-reach,w:2*reach,h:2*reach});
  }
  for(const other of a.shots){
    if(other.active&&other.hostile&&Math.hypot(other.x-x,other.y-y)<radius)other.active=false;
  }
  a.blasts.push({x,y,radius,life:kind==='giant_fire'||kind==='black_sun'?fireBurstLifetime:.25,kind});
  a.impact(x,y);
  a.cues.push('explode');
}

function detonate(a:Arena,s:Shot){
  s.active=false;
  if(s.kind==='bomb'){
    if(s.skill==='gel')explode(a,s.x,s.y,125,s.dmg,['slow','explosion'],undefined,'gel');
    else explode(a,s.x,s.y,95,s.dmg);
  }else if(s.explode)explode(a,s.x,s.y,s.explode,s.dmg,['explosion','magic'],s.wid,s.kind);
}

function hitTarget(a:Arena,s:Shot,e:Enemy){
  let damage=s.dmg;
  if(s.signature==='arc'&&Math.hypot(s.x-s.originX,s.y-s.originY)>=180)damage*=1.10;
  if(s.signature==='ballesta'&&s.hits.size===1)damage*=1.12;
  e.lastWeapon=s.wid??null;
  if(!a.hit(e,damage,s.vx>=0?1:-1,s.kb,s.tags,s.spent))return;
  if(s.source)primaryContact(a,s.source,s,e);
  if(s.signature==='bacul_gel'&&!e.spec.boss&&!e.dead)e.slow=Math.max(e.slow,2.2);
  if(s.signature==='bacul_veri'&&!e.spec.boss&&!e.dead)e.poison=Math.max(e.poison,4.6);
  if(s.signature==='daga_llancadissa'&&!s.hits.size){
    const id=s.signature,cap=a.p.ammoMax(id);
    a.p.ammo[id]=Math.min(cap,(a.p.ammo[id]??cap)+.2);
  }
  s.hits.add(e);
  if(!s.pierce||s.kind==='storm_lance'&&s.hits.size>=stormPierceLimit)s.active=false;
}

function advance(a:Arena,s:Shot,dt:number){
  s.life-=dt;
  s.vy+=s.grav*dt;
  const x=s.x,y=s.y,dx=s.vx*dt,dy=s.vy*dt;
  if(s.life<=0){
    s.x+=dx;s.y+=dy;
    detonate(a,s);
    return;
  }
  // Match combat_flow.path, including its cap on a delayed frame.
  const count=Math.max(1,Math.min(20,Math.ceil(Math.hypot(dx,dy)/8)));
  s.attempted.clear();
  let playerAttempted=false;
  for(let i=1;i<=count;i++){
    s.x=x+dx*(i/count);s.y=y+dy*(i/count);
    const box={x:s.x-s.w/2,y:s.y-s.h/2,w:s.w,h:s.h};
    if((!s.hostile&&!s.scenery&&a.hitStructure?.(box))||a.tiles.solid(s.x,s.y)||((s.kind==='giant_fire'||s.kind==='black_sun')&&a.tiles.solid(s.x+(s.vx>=0?1:-1)*s.w*.35,s.y))){
      detonate(a,s);
      return;
    }
    if(s.hostile){
      if(!playerAttempted&&overlap(box,a.p.hurtbox())){
        playerAttempted=true;
        a.p.damage(s.dmg,s.x);
        if(!s.pierce){s.active=false;return}
      }
    }
    if(s.scenery&&a.sceneryHit(box,s.dmg*a.f.unit,s.x,s.y)){
      s.active=false;return;
    }
    if(!s.hostile)for(const e of a.enemies){
      if(e.dead||s.hits.has(e)||s.attempted.has(e)||!overlap(box,e.hurtbox()))continue;
      if(s.kind==='bomb'||s.explode){detonate(a,s);return}
      s.attempted.add(e);
      hitTarget(a,s,e);
      if(!s.active)return;
    }
  }
}

function age(effects:{life:number}[],dt:number){
  for(let i=effects.length-1;i>=0;i--)if((effects[i].life-=dt)<=0)effects.splice(i,1);
}

export function stepProjectiles(a:Arena,dt:number):void{
  for(const s of a.shots)if(s.active)advance(a,s,dt);
  age(a.bolts,dt);
  age(a.blasts,dt);
}
