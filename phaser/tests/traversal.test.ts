import {readFileSync} from 'node:fs';
import {expect,it} from 'vitest';
import type {Action,Fixture} from '../src/core/types';
import {Journey} from '../src/campaign/journey';
import {Refuge} from '../src/campaign/refuge';
import {fromQuery} from '../src/classes/loadout';
import {generateRegion} from '../src/world/generation';
import type {Rules} from '../src/world/generation/room';
import {Expedition,worldFixture} from '../src/world/expedition';
import {seeds,TILE} from '../src/world/region';

const rules:Rules=JSON.parse(readFileSync('public/fixture/world/rules.json','utf8'));
const base:Fixture=JSON.parse(readFileSync('phaser-audit/fixture.json','utf8'));

// Use route nodes as waypoints. The driver reads the simulation but only
// acts through movement, combat and interaction controls available in play.
// The player uses strong training gear to isolate route accessibility.
function walk(seed:number,n:number,sword:string,journey=new Journey(rules.campaign)){
  const armored=n===5||n===6, rest=n===5&&seed===31749;
  const distance=rest?72:armored?65:78;
  const r=generateRegion(rules,n,seed,journey);
  const q=new URLSearchParams('classe=tanc&j='+sword+'&k=tom_llamps&e=barrera&r=cura&mode=legend');
  const g=new Expedition(worldFixture(fromQuery(base,q),r,q),r,[...journey.completed].join(','),journey),a=g.arena,p=a.p;
  let last=new Set<Action>(),waypoint=1,timeout=0;
  const path=[...r.main,'portal'];
  for(let tick=0;tick<24000&&!g.departure;tick++){
    const keys=new Set<Action>();
    const current=path[waypoint],prev=path[waypoint-1];
    const [tx,ty]=r.points[current],x=(tx+.5)*TILE,y=ty*TILE;
    const dx=x-p.cx,dy=y-(p.y+p.h);
    if(p.hp<=0)throw Error('Defeated between '+prev+' and '+current);
    if(p.hp<p.maxHp*.7&&!a.skills.cooldowns[1]&&!last.has('skill2'))keys.add('skill2');
    if(!a.skills.cooldowns[0]&&g.fighting&&!last.has('skill1'))keys.add('skill1');
    if(g.active){
      const e=(a.director??a.ogre).e,dd=e.cx-p.cx,vert=e.cy-p.cy;
      const dist=Math.abs(dd);
      if(dist>distance||dd*p.face<0)keys.add(dd>0?'right':'left');
      if(p.ground&&vert<-100&&dist<170||last.has('jump')&&p.vy<0)keys.add('jump');
      if(dd*p.face>=-3){
        if(dist<(armored?88:95)&&Math.abs(vert)<e.h/2+40)keys.add('attack');
        else if(dist<=256&&Math.abs(vert)<140&&(p.ammo.tom_llamps??6)>=1)keys.add('attack2');
      }
    }else if(!g.transit.riding){
      if(Math.abs(dx)<9&&Math.abs(dy)<5&&p.ground){
        if(current==='portal'){g.use();if(g.departure)break}
        else {waypoint++;timeout=0}
      }else if(r.points[prev][0]===tx&&Math.abs(dx)<20&&Math.abs(dy)>64&&p.ground){
        g.use(Math.sign(dy));
      }else if(Math.abs(dx)>5)keys.add(dx>0?'right':'left');
      if(p.ground&&p.hitWall&&Math.abs(dx)>20)keys.add('jump');
      if(last.has('jump')&&p.vy<0)keys.add('jump');
    }
    if(!g.transit.riding&&!g.active){
      if(g.prompt.includes('Descansa')||g.prompt.includes('Cor de vida'))g.use();
      if(Math.abs(dx)>155&&p.ground&&p.rollCd===0&&g.fighting)keys.add('dash');
    }
    if(!g.transit.riding&&p.hp<p.maxHp*.58&&p.flasks>0&&!p.attack&&!keys.has('skill2')&&p.ground){
      keys.clear();keys.add('heal');
    }
    if(rest&&!g.active&&waypoint===path.length-2&&Math.abs(dx)>1600&&p.ground&&p.hp<p.maxHp*.95){
      if(!g.fighting)keys.clear();
      if(!a.skills.cooldowns[1])keys.add('skill2');
    }
    if(++timeout>6500)throw Error('Stuck between '+prev+' and '+current+' at '+p.cx+', '+p.cy);
    g.step(1/60,{held:keys,pressed:new Set([...keys].filter(k=>!last.has(k)))});
    last=keys;
  }
  expect(p.hp).toBeGreaterThan(0);
  expect(g.unlocked).toBe(true);
  expect(g.departure).toBe(true);
  return g;
}

for(const seed of seeds)for(let n=0;n<8;n++)it('walks '+seed+' / '+n+' from entry to portal',()=>{
  walk(seed,n,n===5||n===6?'gran':'guadanya');
},30000);

for(const seed of seeds)it('carries gear, mutations and route bonuses through five biomes on '+seed,()=>{
  const journey=new Journey(rules.campaign),route=[0,1,3,6,5];
  for(const [index,n] of route.entries()){
    const g=walk(seed,n,'gran',journey);
    expect(g.visited).toEqual(route.slice(0,index+1));
    expect(g.arena.p.kit).toEqual(['gran','tom_llamps']);
    if(n===5){
      expect(g.routes).toEqual([]);
      expect(g.f.modifiers?.mutations).toEqual(['duel','guard','focus']);
      expect(g.f.modifiers?.relics).toContain('memory');
      expect(g.cells).toBeGreaterThanOrEqual(80);
      expect(g.arena.p.maxHp).toBeGreaterThanOrEqual(158);
      break;
    }
    const home=new Refuge(g);
    expect(home.confirm(['duel','guard','focus'])).toBe('');
    if(!journey.equipped.has('memory'))expect(journey.relic('memory')).toBe('');
    expect(home.leave(route[index+1])).toBe(true);
  }
},30000);
