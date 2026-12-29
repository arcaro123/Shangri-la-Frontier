import {readFileSync} from 'node:fs';
import {expect,it} from 'vitest';
import {Journey} from '../src/campaign/journey';
import {Legacy} from '../src/narrative/history';
import {fromQuery} from '../src/classes/loadout';
import {Expedition,worldFixture} from '../src/world/expedition';
import {generateRegion} from '../src/world/generation';
import {compactLayout,type Landmark,type MapVariant} from '../src/world/region';
import {enhancedSecret,inSecret,secretPads} from '../src/world/secret-room';
import {Chart} from '../src/ui/chart';
import {snapshot,restore,check,revive} from '../src/saves/snapshot';
import type {Action} from '../src/core/types';

const fixture=(k:string)=>JSON.parse(readFileSync('public/fixture/'+k+'.json','utf8'));
const f=fixture('fixture'),rules=fixture('world/rules'),book=fixture('home/home');
const catalog={f,book,data:rules.campaign};
const idle={held:new Set<Action>(),pressed:new Set<Action>()};
function boot(id:number,v:MapVariant,seed:number){
  const journey=new Journey(rules.campaign);
  journey.home=new Legacy(book);journey.home.intro=true;journey.home.seed=seed;
  const r=generateRegion(rules,id,seed,undefined,compactLayout(v)),q=new URLSearchParams();
  const g=new Expedition(worldFixture({...fromQuery(structuredClone(f),q),movementProfile:'agile'},r,q),r,'',journey,true);
  return g;
}
function interaction(g:Expedition,o:Landmark){
  g.setPosition([o.x,o.y]);g.step(1/60,idle);expect(g.use()).toBe(true);
}
function visitVault(g:Expedition,o:Landmark){
  g.setPosition([o.x,o.y]);g.step(1/60,idle);
}
function wait(g:Expedition,ticks:number){for(let i=0;i<ticks;i++)g.step(1/60,idle);}
function take(g:Expedition,slot:number){
  const pad=g.secretPads[slot];
  expect(pad).toBeDefined();
  g.setPosition([pad.x,pad.y]);wait(g,49);
  expect(g.secretOffering).toBe(false);expect(g.secretReward).toBe(true);
  return pad.gear;
}

it('hides the carved secret tiles rather than an entire adjacent rectangle',()=>{
  const g=boot(0,2,415),r=g.r,chart=new Chart(r),s=r.secrets[0];
  const [col,roof]=s.areas![2];
  const background=s.areas!.find(([x,y])=>s.areas!.some(([_,other])=>other<y)&&!inSecret(s,x,y-1));
  expect(background).toBeTruthy();
  const [qx,qy]=background!;
  chart.revealArea((col+.5)*32,(roof+.5)*32,new Set(),19);
  expect(chart.seen(qx,qy-1)).toBe(true);
  expect(chart.seen(col,roof)).toBe(false);
  chart.revealArea((col+.5)*32,(roof+.5)*32,new Set([0]),19);
  expect(chart.seen(col,roof)).toBe(true);
});
for(const id of [0,2,3,7])it('solves biome '+id+' with one reward and restores the claimed state',()=>{
  const g=boot(id,1,415),r=g.r,j=g.journey!,m=r.mystery!;
  const stones=r.objects.filter(o=>o.id?.startsWith('stone'));
  expect(stones.length).toBe(3);
  const clue=r.objects.find(o=>o.id==='clue')!;
  g.setPosition([clue.x,clue.y]);g.step(1/60,idle);
  expect(g.transit.found.has(0)).toBe(true);
  if(m.rule!=='switch'){
    const wrong=(m.answer[0]+1)%3;interaction(g,stones[wrong]);
    expect(g.solved).toBe(false);expect(g.secretPulse?.kind).toBe('wrong');
  }
  for(const s of m.answer)interaction(g,stones[s]);
  expect(g.solved).toBe(true);
  const pedestal=r.objects.find(o=>o.id==='vault');
  if(pedestal){
    expect(g.weaponLoot.drops).toHaveLength(0);
    visitVault(g,pedestal);
    if(id===7){
      const guard=g.arena.enemies.find(e=>e.spec.id==='vault-guardian-7')!;
      expect(guard.spec.sheet).toBe('skeleton');
      expect(g.secretReward).toBe(false);
      // A defeated guardian is remembered even if the player leaves before claiming.
      g.rewards.defeated.add(guard.spec.id);guard.hp=0;guard.enter('dead',0);
      const reload=boot(id,1,415);
      restore(reload,check(snapshot(j,g),catalog).run!);
      visitVault(reload,reload.r.objects.find(o=>o.id==='vault')!);
      expect(reload.arena.enemies.some(e=>e.spec.id==='vault-guardian-7')).toBe(false);
      expect(reload.secretOffering).toBe(true);
      wait(g,1);
    }
  }
  expect(g.secretOffering).toBe(true);
  expect(g.secretPads).toHaveLength(2);expect(g.weaponLoot.drops).toHaveLength(0);
  const pending=check(snapshot(j,g),catalog),offered=boot(id,1,415);
  restore(offered,pending.run!);
  expect(offered.secretPads).toEqual(g.secretPads);
  const chosen=take(g,id%2);
  expect(g.weaponLoot.drops).toHaveLength(1);
  const rolled=g.weaponLoot.drops[0].gear;expect(rolled).toEqual(chosen);
  expect(rolled.q).toBe(id>=4?2:1);expect(rolled.finish).toBeGreaterThan(0);
  expect(g.arena.p.kit).toEqual(fromQuery(structuredClone(f),new URLSearchParams()).kit);
  const saved=check(snapshot(j,g),catalog);
  const next=boot(id,1,415);
  expect(revive(saved,catalog).home!.seed).toBe(415);
  restore(next,saved.run!);
  expect(next.transit.found.has(0)).toBe(true);
  expect(next.secretReward).toBe(true);
  expect(next.weaponLoot.drops).toEqual(g.weaponLoot.drops);
  interaction(next,next.r.objects.find(o=>o.id==='stone0')!);
  expect(next.weaponLoot.drops).toHaveLength(1);
});
it('keeps a reward possible on seeds with no inner annex',()=>{
  const g=(()=>{
    for(const seed of [0,42,415,31749,31750,31751,4294967295])for(let id=0;id<8;id++){
      const region=boot(id,2,seed);
      if(!region.r.objects.some(o=>o.id==='vault'))return region;
    }
    throw Error('No s’ha trobat una variant sense annex');
  })();
  for(const s of g.r.mystery!.answer)interaction(g,g.r.objects.find(o=>o.id==='stone'+s)!);
  expect(g.solved&&g.secretOffering).toBe(true);
  take(g,1);expect(g.weaponLoot.drops).toHaveLength(1);
});
it('checks physical access from the hidden entrance to the seal across all sixteen maps',()=>{
  for(let id=0;id<8;id++)for(const v of [1,2] as const){
    const g=boot(id,v,31749),r=g.r,p=g.arena.p,a=g.arena,s=r.secrets[0];
    const clue=r.objects.find(o=>o.id==='clue')!,stones=r.objects.filter(o=>o.id?.startsWith('stone'));
    expect(enhancedSecret(r)).toBe(true);
    expect(stones).toHaveLength(3);
    const [tx,ty]=s.mouth;
    g.setPosition([tx*32+16,ty*32]);
    p.invuln=200;
    let last=new Set<Action>();
    for(const o of [clue,...r.mystery!.answer.map(i=>stones[i])]){
      let reach=false;
      for(let n=0;n<600;n++){
        const dx=o.x-p.cx,dy=o.y-(p.y+p.h);
        if(Math.abs(dx)<15&&Math.abs(dy)<8&&p.ground){reach=true;break;}
        const held=new Set<Action>();
        if(Math.abs(dx)>7)held.add(dx>0?'right':'left');
        if(last.has('jump')&&p.vy<0||p.ground&&!last.has('jump')&&(p.hitWall!==0||Math.abs(dx)<19&&dy<-6))held.add('jump');
        g.step(1/60,{held,pressed:new Set([...held].filter(k=>!last.has(k)))});
        last=held;
      }
      expect(reach,'biome '+id+' map '+v+' '+o.id).toBe(true);
      expect(g.use()).toBe(true);
    }
    expect(g.solved,'biome '+id+' map '+v).toBe(true);
    expect(a.p.hp).toBeGreaterThan(0);
  }
},20000);

it('does not take offerings when crossing a pad, cancels progress when leaving and only gives one',()=>{
  const g=boot(0,2,415),r=g.r,anchor=r.objects.find(o=>o.id==='vault')!;
  g.transit.found.add(0);g.solved=true;visitVault(g,anchor);
  const [a,b]=g.secretPads;
  g.setPosition([a.x,a.y]);wait(g,20);
  expect(g.secretMeter).toBeGreaterThan(0);expect(g.weaponLoot.drops).toHaveLength(0);
  g.setPosition([anchor.x,anchor.y]);wait(g,1);
  expect(g.secretMeter).toBe(0);
  g.setPosition([b.x,b.y]);
  const step={held:new Set<Action>(['right']),pressed:new Set<Action>()};
  for(let i=0;i<50;i++)g.step(1/60,step);
  expect(g.secretReward).toBe(false);
  take(g,0);g.setPosition([b.x,b.y]);wait(g,70);
  expect(g.weaponLoot.drops).toHaveLength(1);
});
it('gives two stable, distinct rewards on reachable pedestals in 112 generated layouts',()=>{
  for(const seed of [0,42,415,31749,31750,31751,4294967295])for(let id=0;id<8;id++)for(const v of [1,2] as const){
    const g=boot(id,v,seed),r=g.r,anchor=r.objects.find(o=>o.id==='vault')??r.objects.find(o=>o.id==='stone1')!;
    const pads=secretPads(r,g.f,anchor);
    expect(pads,'seed '+seed+' biome '+id+' map '+v).toHaveLength(2);
    const puzzle=r.objects.filter(o=>o.id==='clue'||o.id?.startsWith('stone')||o.id==='return')
      .sort((a,b)=>a.x-b.x);
    expect(puzzle).toHaveLength(5);
    expect(new Set(puzzle.map(o=>o.y)).size).toBe(1);
    const row=puzzle[0].y/32,left=Math.floor(puzzle[0].x/32),right=Math.floor(puzzle.at(-1)!.x/32);
    for(let x=left;x<=right;x++){
      expect(r.grid[row][x]).toBe('#');
      expect([1,2,3].every(d=>r.grid[row-d][x]==='.')).toBe(true);
    }
    expect(new Set(pads.map(p=>p.y)).size).toBe(1);

    expect(pads[0].gear.id).not.toBe(pads[1].gear.id);
    expect(pads.map(p=>p.gear.finish)).toEqual([2,3]);
  }
},20000);
