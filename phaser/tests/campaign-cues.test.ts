import {readFileSync} from 'node:fs';
import {expect,it} from 'vitest';
import {challenge} from '../src/bosses/challenge';
import {Director} from '../src/bosses/director';
import {campaignGuardianCue} from '../src/bosses/campaign-cues';
import {bossPace} from '../src/bosses/progression';
import type {Fixture} from '../src/core/types';
import {Arena} from '../src/world/arena';

const f=JSON.parse(readFileSync('public/fixture/fixture.json','utf8')) as Fixture;
const kinds=[
  ['GolemBoss',4],['SpiderQueen',2],['GhostBoss',3],['BlackKnight',6],
  ['ArchMage',6],['DragonBoss',1],['KingBoss',5]
] as const;
function setup(kind:string,level:number,phase=1){
  const a=new Arena(challenge(f,kind,phase)),e=a.enemies.find(e=>e.spec.boss)!;
  const b=new Director(a,e,kind,bossPace(level));
  b.visualPhase=phase;
  return b;
}
const step=(b:Director)=>b.step(1/60);
function until(b:Director,ready:()=>boolean,frames=460){
  for(let i=0;i<frames&&!ready();i++)step(b);
  expect(ready(),b.kind+'/'+b.action).toBe(true);
}
for(const [kind,id] of kinds)it('provides a named cue for all '+kind+' damaging preparations',()=>{
  const keys=Object.keys(setup(kind,id).kit.actions).filter(k=>k!=='blink'&&k!=='demolition');
  for(const key of keys){
    const b=setup(kind,id,key==='crown'?3:1);
    b.begin(key);
    until(b,()=>!!campaignGuardianCue(b));
    const status=campaignGuardianCue(b)!;
    expect(status.status.length).toBeGreaterThan(5);
    expect(status.progress).toBeGreaterThan(0);
    expect(status.progress).toBeLessThanOrEqual(1);
    expect(!!b.script).toBe(true);
  }
});

it('shows actual formation widths and a countdown before an attack changes phase',()=>{
  const b=setup('GolemBoss',4,2),s=b.special;
  s.phase=2;s.cool=0;b.idle=12;
  until(b,()=>s.warning>0);
  expect(campaignGuardianCue(b)?.status).toBe('Pols de pedra');
  expect(campaignGuardianCue(b)?.progress).toBe(1);
  expect(s.zones.length).toBeGreaterThan(0);
  expect(Math.max(...s.zones)-Math.min(...s.zones)).toBeGreaterThan(2*s.width);
  step(b);expect(campaignGuardianCue(b)?.progress).toBeLessThan(1);
});

it('the spectral mage becomes visible before its apparition can strike and only opens afterwards',()=>{
  const b=setup('GhostBoss',3);
  b.begin('vanish');
  until(b,()=>b.tele>0);
  expect(b.alpha).toBe(255);
  expect(campaignGuardianCue(b)?.status).toBe('Tall de l’aparició');
  expect(b.a.shots.filter(x=>x.active)).toHaveLength(0);
  until(b,()=>campaignGuardianCue(b)?.status==='Mag exposat');
  expect(b.a.shots.filter(x=>x.active)).toHaveLength(0);
  expect(b.a.hazards[0].visual).toBe('echo');
  expect(b.e.vx).toBe(0);
  until(b,()=>!b.script);
  expect(campaignGuardianCue(b)).toBeUndefined();
});

it('the spider follows the warned direction even if the player changes sides',()=>{
  const b=setup('SpiderQueen',2),p=b.a.p,e=b.e;
  p.x=e.cx-p.w/2-120;
  b.begin('pounce');step(b);
  expect(campaignGuardianCue(b)?.status).toBe('Salt de la reina a l’esquerra');
  p.x=e.cx+150;
  until(b,()=>e.vy<0);
  expect(e.vx).toBeLessThan(0);
  until(b,()=>campaignGuardianCue(b)?.status==='La reina es refà');
  expect(e.ground).toBe(true);
  expect(b.a.shots.filter(s=>s.active&&s.kind==='wave')).toHaveLength(0);
  expect(b.a.hazards[0].visual).toBe('clawfall');
});

it('prioritizes the formation, never leaving a cue for a dead boss or native practice',()=>{
  const b=setup('KingBoss',5,3);
  b.begin('crown');step(b);
  b.phaseChange=.7;expect(campaignGuardianCue(b)?.status).toBe('Canvi de fase');
  b.e.hp=0;expect(campaignGuardianCue(b)).toBeUndefined();
  const a=new Arena(challenge(f,'GhostBoss',1)),native=a.director!;
  native.begin('ring');step(native);
  expect(campaignGuardianCue(native)).toBeUndefined();
});
