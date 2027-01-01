import {readFileSync} from 'node:fs';
import {expect,it} from 'vitest';
import {challenge} from '../src/bosses/challenge';
import {campaignGuardianCue} from '../src/bosses/campaign-cues';
import {demolitionLane,demolitionCharge,demolitionReady} from '../src/bosses/knight-demolition';
import {bossPace} from '../src/bosses/progression';
import {overlap,type Action,type Fixture,type Input} from '../src/core/types';
import {Arena} from '../src/world/arena';

const base=JSON.parse(readFileSync('public/fixture/fixture.json','utf8')) as Fixture;
const dt=1/60,idle:Input={held:new Set(),pressed:new Set()};
function encounter(escape=false,kind='BlackKnight',biome=5){
  const f=challenge(base,kind,1);
  const a=new Arena(f),e=a.enemies.find(e=>e.spec.boss)!;
  e.spec.arena=[0,f.width];
  a.bindGuardian(e,bossPace(biome));
  const b=a.director!,p=a.p;
  e.x=e.prevX=f.width*.5-e.w/2;e.y=f.floor-e.h;
  p.x=f.width*(escape?.6:.65)-p.w/2;p.y=f.floor-p.h;
  p.ground=true;p.invuln=600;p.shield=100000;p.shieldT=600;
  b.special.phase=3;b.special.cool=99;
  return {a,e,b,p};
}
function begin(a:Arena){
  const b=a.director!;
  b.e.hp=b.e.maxHp*.32;
  b.idle=0;
  a.step(dt,idle);
  expect(b.action).toBe('demolition');
  a.step(dt,idle);
  const crack=a.hazards.find(h=>h.visual==='demolition')!;
  expect(crack.delay).toBeCloseTo(demolitionCharge+b.pace!.warning);
  expect(campaignGuardianCue(b)).toBeUndefined();
  expect(a.cues).not.toContain('trap_warning');
  return crack;
}

it('leaves a reachable flank on either side while marking one locked direction',()=>{
  for(const arena of [[0,248],[770,1410]] as [number,number][])for(const facing of [-1,1]){
    for(const cx of [arena[0]+34,(arena[0]+arena[1])/2,arena[1]-35]){
      const box=demolitionLane(arena,cx,420,facing);
      expect(box.x).toBeGreaterThanOrEqual(arena[0]);
      expect(box.x+box.w).toBeLessThanOrEqual(arena[1]);
      expect(box.w).toBeLessThanOrEqual(408);
      expect(facing>0?box.x-arena[0]:arena[1]-box.x-box.w).toBeGreaterThanOrEqual(68);
      expect(overlap(box,{x:box.x+5,y:302,w:20,h:18})).toBe(false);
    }
  }
});

it('belongs only to the final-route Knight and only below a third of health',()=>{
  const {b,e}=encounter();
  e.hp=e.maxHp*.34;
  expect(b.kit.options(b)).not.toContain('demolition');
  e.hp=e.maxHp*.32;
  expect(b.kit.options(b)).toEqual(['demolition']);
  for(const [id,n] of [['BlackKnight',6],['KingBoss',5]] as const){
    const other=encounter(false,id,n);
    other.e.hp=other.e.maxHp*.2;
    expect(other.b.kit.options(other.b)).not.toContain('demolition');
  }
  const native=new Arena(challenge(base,'BlackKnight',3)).director!;
  expect(native.kit.options(native)).not.toContain('demolition');
});

it('holds the initial line without any UI cue, then kills once regardless of defense',()=>{
  const {a,b,p}=encounter(),hp=p.hp;
  const crack=begin(a),box=crack.box();
  for(let i=0;i<190;i++)a.step(dt,idle);
  expect(b.tele).toBeGreaterThan(.1);
  expect(crack.box()).toEqual(box);
  expect(p.hp).toBe(hp);
  expect(p.shield).toBeGreaterThan(1000);
  p.roll=.6;const x=p.x;
  for(let i=0;i<45&&p.hp>0;i++){p.x=x;a.step(dt,idle)}
  expect(p.hp).toBe(0);
  expect(demolitionReady(b)).toBe(false);
  expect(a.cues).toContain('die');
});

it('moving to the flank evades the hit and leaves the Knight vulnerable for a counter',()=>{
  const {a,b,e,p}=encounter(true),hp=p.hp,normal=e.vulnerability;
  const crack=begin(a),box=crack.box();
  const move=new Set<Action>(['left']);
  for(let i=0;i<100&&p.cx+p.w/2>box.x-10;i++)a.step(dt,{held:move,pressed:new Set()});
  expect(p.cx+p.w/2).toBeLessThanOrEqual(box.x-10);
  for(let i=0;i<240&&b.tele>0;i++)a.step(dt,idle);
  expect(p.hp).toBe(hp);
  expect(demolitionReady(b)).toBe(false);
  expect(e.vulnerability).toBeCloseTo(normal*1.5);
  expect(b.block).toBe(false);
  for(let i=0;i<103;i++)a.step(dt,idle);
  expect(e.vulnerability).toBeCloseTo(normal);
});
