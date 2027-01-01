import {readFileSync} from 'node:fs';
import {expect,it} from 'vitest';
import {challenge} from '../src/bosses/challenge';
import {Director} from '../src/bosses/director';
import {bossPace} from '../src/bosses/progression';
import {Arena} from '../src/world/arena';
import {overlap,type Fixture} from '../src/core/types';

const base=JSON.parse(readFileSync('public/fixture/fixture.json','utf8')) as Fixture;
function setup(kind:string,level:number,phase=1){
  const a=new Arena(challenge(base,kind,phase)),e=a.enemies.find(e=>e.spec.boss)!;
  const [lo,hi]=e.spec.arena??[0,a.f.width];
  e.x=(lo+hi)/2-100-e.w/2;e.y=a.f.floor-e.h;
  a.p.x=(lo+hi)/2+50-a.p.w/2;a.p.y=a.f.floor-a.p.h;
  const b=new Director(a,e,kind,bossPace(level));b.visualPhase=phase;
  return {a,b,e,p:a.p};
}
const tick=(b:Director)=>b.step(1/60);

it('the Captain announces one low hook sweep, which leaves headroom and an exposed recovery',()=>{
  const a=new Arena(challenge(base,'CapitaBoss',1)),e=a.enemies[0],p=a.p;
  a.bindGuardian(e,bossPace(0));
  const b=a.guardian!;
  e.x=a.f.width/2;e.y=a.f.floor-e.h;p.x=e.x+80;
  b.begin('swipe',p);b.tickScript(1/60,p,false);
  const [h]=a.hazards;
  expect(h.visual).toBe('hook-sweep');
  expect(h.delay).toBe(b.tell);
  const box=h.box();
  expect(box.y+box.h).toBe(e.y+e.h);
  for(let i=0;i<80&&b.exposed===undefined;i++)b.tickScript(1/60,p,false);
  expect(b.exposed).toBeGreaterThan(0);
  expect(a.hazards).toHaveLength(1);
});

it('silk changes safe footing, not the aim of a spread of shots',()=>{
  const {a,b,p}=setup('SpiderQueen',2);
  b.begin('web');tick(b);
  expect(a.shots.filter(s=>s.active)).toHaveLength(0);
  const boxes=a.hazards.map(h=>h.box()).sort((a,b)=>a.x-b.x);
  expect(a.hazards.every(h=>h.visual==='silk'&&h.delay!>.6&&h.life>.8)).toBe(true);
  expect(boxes[1].x-(boxes[0].x+boxes[0].w)).toBeGreaterThanOrEqual(40);
  expect(boxes.some(box=>overlap(box,p.hurtbox()))).toBe(true);
  p.y-=40;
  expect(boxes.some(box=>overlap(box,p.hurtbox()))).toBe(false);
});

it('an apparition records its first target then echoes on the flanks, not on the new player',()=>{
  const {a,b,p}=setup('GhostBoss',3);
  b.begin('ring');tick(b);
  expect(a.hazards).toHaveLength(3);
  const boxes=a.hazards.map(h=>h.box());
  p.x+=250;tick(b);
  expect(a.hazards.map(h=>h.box())).toEqual(boxes);
  expect(a.hazards[1].delay).toBeCloseTo(a.hazards[0].delay!+.48);
  expect(a.hazards.every(h=>h.visual==='echo')).toBe(true);
});

it('arcane bands do not overlap horizontally in time or share the same jump requirement',()=>{
  const {a,b,p}=setup('ArchMage',6);
  b.begin('ring');tick(b);
  const [low,high]=a.hazards;
  expect(low.visual).toBe('rune');expect(high.visual).toBe('rune');
  expect(low.delay!+low.life).toBeLessThan(high.delay!);
  expect(overlap(low.box(),p.hurtbox())).toBe(true);
  expect(overlap(high.box(),p.hurtbox())).toBe(false);
  p.y-=47;
  expect(overlap(low.box(),p.hurtbox())).toBe(false);
  expect(overlap(high.box(),p.hurtbox())).toBe(true);
});

it('royal formation telegraphs four dart positions but fires only two ordered ranks in two open lanes',()=>{
  const {a,b}=setup('KingBoss',7,2);
  b.begin('orbs');tick(b);
  expect(a.hazards).toHaveLength(4);
  expect(a.hazards.every(h=>h.dmg===0&&h.delay!>.6)).toBe(true);
  for(let i=0;i<100&&!a.shots.some(s=>s.active);i++)tick(b);
  const first=a.shots.filter(s=>s.active);
  expect(first).toHaveLength(2);
  expect(first.every(s=>s.vx===first[0].vx&&s.vy===0)).toBe(true);
  expect(Math.abs(first[0].originY-first[1].originY)).toBe(43);
  for(let i=0;i<60&&a.shots.filter(s=>s.active).length===2;i++)tick(b);
  const next=a.shots.filter(s=>s.active).slice(2);
  expect(next).toHaveLength(2);
  expect(Math.abs(next[0].originY-next[1].originY)).toBe(129);
});
