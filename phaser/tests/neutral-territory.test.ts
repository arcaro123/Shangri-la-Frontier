import {readFileSync} from 'node:fs';
import {expect,it} from 'vitest';
import {Journey} from '../src/campaign/journey';
import type {ActorSpec,Fixture,Input} from '../src/core/types';
import {Legacy} from '../src/narrative/history';
import {snapshot,restore,check} from '../src/saves/snapshot';
import {Arena} from '../src/world/arena';
import {Expedition,worldFixture} from '../src/world/expedition';
import {generateRegion} from '../src/world/generation';
import type {Rules} from '../src/world/generation/room';
import {compactLayout,type Region} from '../src/world/region';

const read=(path:string)=>JSON.parse(readFileSync('public/fixture/'+path+'.json','utf8'));
const rules:Rules=read('world/rules'),base:Fixture=read('fixture'),book=read('home/home');
const idle:Input={held:new Set(),pressed:new Set()};
function arena(wall=false,gap=190){
  const body=(id:string,x:number,neutral?:true):ActorSpec=>{
    const ref=base.roster!.Golem.sizes.petit;
    return {...ref,id,x,y:256-ref.h,ground:true,...(neutral?{neutral}:{})};
  };
  const n=body('field-0',220,true),victim=body('field-1',220+gap);
  const fill=wall?'#'+'.'.repeat(10)+'#'+'.'.repeat(51)+'#':'#'+'.'.repeat(62)+'#';
  const f={...structuredClone(base),actors:[n,victim],exploring:true,grid:[
    '#'.repeat(64),...Array(7).fill(fill),'#'.repeat(64),'#'.repeat(64)
  ],player:{...base.player,x:120,y:256-base.player.h,ground:true}};
  return new Arena(f);
}
function game(){
  const j=new Journey(rules.campaign);
  j.home=new Legacy(book);j.home.intro=true;j.home.seed=31749;
  let r:Region|undefined;
  for(let id=0;id<8;id++){
    const maybe=generateRegion(rules,id,j.home.seed,undefined,compactLayout(1));
    if(maybe.enemies.some(e=>e.neutral)){r=maybe;break}
  }
  expect(r).toBeDefined();
  const g=new Expedition(worldFixture(structuredClone(base),r!,new URLSearchParams()),r!,'',j);
  return {g,j,r:r!};
}
it('selects stable optional field monsters, never in boss and ambush actors or the classic layout',()=>{
  let found=0;
  for(let id=0;id<8;id++)for(const type of [1,2] as const){
    const r=generateRegion(rules,id,31749,undefined,compactLayout(type));
    const neutral=r.enemies.filter(e=>e.neutral);
    if(!neutral.length)continue;
    expect(neutral.length).toBe(1);
    expect(generateRegion(rules,id,31749,undefined,compactLayout(type)).enemies.filter(e=>e.neutral)).toEqual(neutral);
    const [n]=neutral;
    for(const o of r.objects){
      expect(o.reward?.vault_guard===n.key&&n.key!==undefined).toBe(false);
      for(const w of o.wave??[])expect(w.neutral).toBeUndefined();
      if(o.kind==='boss'||o.kind==='ambush')expect(n.x<=o.left!-170||n.x>=o.right!+170||Math.abs(n.y-o.y)>=230).toBe(true);
    }
    found++;
  }
  expect(found).toBeGreaterThanOrEqual(10);
  expect(generateRegion(rules,0,31749).enemies.filter(e=>e.neutral)).toHaveLength(0);
});
it('does not attack a nearby passer-by and warns visibly before attacking after a hit',()=>{
  const a=arena(),[n,other]=a.enemies;
  other.enter('dead',0);
  const initial=a.p.hp,originalDamage=n.spec.dmg,originalHp=n.maxHp;
  a.p.x=n.cx-48-a.p.w/2;
  for(let i=0;i<180;i++)a.step(1/60,idle);
  expect(n.passive).toBe(true);
  expect(n.state).toBe('idle');
  expect(a.p.hp).toBe(initial);
  a.hit(n,1,1,0,['magic']);
  expect(n.passive).toBe(false);
  expect(n.angerTell).toBeGreaterThan(.8);
  expect(n.maxHp).toBeCloseTo(originalHp*1.55);
  expect(n.spec.dmg).toBeCloseTo(originalDamage*1.65);
  expect(a.f.actors[0].dmg).toBe(originalDamage);
  for(let i=0;i<49;i++)a.step(1/60,idle);
  expect(a.p.hp).toBe(initial);
  for(let i=0;i<300;i++)a.step(1/60,idle);
  expect(a.p.hp).toBeLessThan(initial);
});
it('witnesses nearby deaths only and does not become stronger twice',()=>{
  for(const [wall,gap,hostile] of [[false,190,true],[false,510,false],[true,190,false]] as const){
    const a=arena(wall,gap),[n,victim]=a.enemies;
    // Test the arena death hook, not the projectile wall test.
    a.hit(victim,victim.maxHp*10,1,0,['magic']);
    expect(victim.dead).toBe(true);
    expect(n.enraged).toBe(hostile);
    if(hostile){
      const max=n.maxHp,dmg=n.spec.dmg;
      a.hit(n,1,1,0,['magic']);
      expect(n.maxHp).toBe(max);
      expect(n.spec.dmg).toBe(dmg);
    }
  }
});
it('restores earned anger once, but accepts older checkpoints without it',()=>{
  const {g,j,r}=game(),n=g.arena.enemies.find(e=>e.passive)!;
  g.arena.hit(n,5,1,0,['magic']);
  const catalog={f:base,book,data:rules.campaign};
  const s=check(snapshot(j,g),catalog);
  expect(s.run?.neutralRage?.[n.spec.id]).toBe(n.hp);
  const newRun=()=>new Expedition(worldFixture(structuredClone(base),r,new URLSearchParams()),r,'',j);
  const resumed=newRun();
  restore(resumed,s.run!);
  const after=resumed.arena.enemies.find(e=>e.spec.id===n.spec.id)!;
  expect(after.enraged).toBe(true);
  expect(after.hp).toBe(n.hp);
  expect(after.spec.dmg).toBe(n.spec.dmg);
  const old=check({...s,run:{...s.run,neutralRage:undefined}},catalog);
  const legacy=newRun();
  restore(legacy,old.run!);
  expect(legacy.arena.enemies.find(e=>e.spec.id===n.spec.id)?.passive).toBe(true);
});
