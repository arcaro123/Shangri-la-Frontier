import {readFileSync} from 'node:fs';
import {expect,it} from 'vitest';
import {SilkThread,loomThreads,loomVolley,loomFlank,chooseLoomPattern} from '../src/bosses/silk-threads';
import {Arena} from '../src/world/arena';
import {bossPace} from '../src/bosses/progression';
import {challenge} from '../src/bosses/challenge';
import type {Fixture,Input} from '../src/core/types';

const fixture=JSON.parse(readFileSync('public/fixture/fixture.json','utf8')) as Fixture;
const idle:Input={held:new Set(),pressed:new Set()};
function spider(health=.6,roll=0){
  const a=new Arena(challenge(fixture,'SpiderQueen',1)),e=a.enemies.find(e=>e.spec.boss)!;
  a.bindGuardian(e,bossPace(2));
  const b=a.director!,center=(b.arena[0]+b.arena[1])*.5;
  b.random=()=>roll;
  e.hp=e.maxHp*health;e.x=center-185-e.w/2;e.y=b.floor-e.h;e.ground=true;
  const p=a.p;
  p.x=center-p.w/2;p.y=b.floor-p.h;p.ground=true;
  return {a,e,b,p};
}

it('does not damage inside the enclosing rectangle away from the finite thread',()=>{
  const silk=new SilkThread([0,0],[100,100],7);
  expect(silk.hits({x:4,y:82,w:20,h:18})).toBe(false);
  expect(silk.hits({x:40,y:48,w:15,h:13})).toBe(true);
  expect(silk.hits({x:108,y:103,w:13,h:11})).toBe(false);
});

it('extends the individual diagonals and low line past both walls',()=>{
  const floor=450,[one,two,low]=loomThreads([0,840],floor,400,1);
  expect(one.from[0]).toBeGreaterThan(840);
  expect(one.to[0]).toBeLessThan(0);
  expect(two.from[0]).toBeLessThan(0);
  expect(two.to[0]).toBeGreaterThan(840);
  expect(one.from[1]).toBeLessThan(one.to[1]);
  expect(two.from[1]).toBeLessThan(two.to[1]);
  for(const x of [30,385,800])expect(low.hits({x,y:floor-39,w:24,h:39})).toBe(true);
  expect(low.hits({x:385,y:floor-108,w:30,h:42})).toBe(false);
});

it('keeps a jump-height gap between the high canopy and low thread',()=>{
  const floor=450,volley=loomVolley([0,840],floor,1);
  expect(volley).toHaveLength(7);
  for(const x of [14,240,410,800]){
    expect(volley.some(l=>l.hits({x,y:floor-89,w:24,h:38}))).toBe(false);
    expect(volley.some(l=>l.hits({x,y:floor-38,w:24,h:38}))).toBe(true);
  }
});

it('unlocks on the second phase and damages only during the announced window',()=>{
  const {a,b,p}=spider();
  const firstPhase=spider(1).b;
  expect(firstPhase.kit.options(firstPhase)).not.toContain('threads');
  expect(b.kit.options(b)).toContain('threads');
  b.begin('threads');
  a.step(1/60,idle);
  const h=a.hazards.find(h=>h.thread)!;
  expect(h.delay).toBeGreaterThan(.8);
  const first=h.thread!,positions=[first.from,first.to];
  const hp=p.hp;
  for(let i=0;i<36;i++)a.step(1/60,idle);
  expect(p.hp).toBe(hp);
  expect([h.thread!.from,h.thread!.to]).toEqual(positions);
  for(let i=0;i<60&&p.hp===hp;i++)a.step(1/60,idle);
  expect(p.hp).toBeLessThan(hp);
});

it('warns and releases three single strands then a simultaneous volley',()=>{
  const {a,b,p}=spider();
  p.invuln=999;
  b.begin('threads');
  a.step(1/60,idle);
  const seen=new Set<SilkThread>(),warning:number[]=[],active:number[]=[];
  for(let i=0;i<470&&b.script;i++){
    a.step(1/60,idle);
    const lines=a.hazards.filter(h=>h.thread);
    for(const h of lines)seen.add(h.thread!);
    const charging=lines.filter(h=>(h.delay??0)>0).length;
    const released=lines.length-charging;
    if(charging&&warning.at(-1)!==charging)warning.push(charging);
    if(released&&active.at(-1)!==released)active.push(released);
    if(charging===7)expect(released).toBe(0);
  }
  expect(warning).toEqual([1,7]);
  expect(active).toEqual([1,7]);
  expect(seen.size).toBe(10);
  expect(b.script).toBeNull();
});

it('lets a normal jump clear the finale while standing still takes damage',()=>{
  function play(jump:boolean){
    const {a,b,p}=spider();
    const jumpInput=new Set(['jump'] as const);
    p.invuln=300;
    b.begin('threads');
    let pass=-Infinity,started=false;
    const hp=p.hp;
    for(let i=0;i<470&&b.script;i++){
      const salvo=a.hazards.filter(h=>h.thread&&(h.delay??0)>0);
      if(!started&&salvo.length===7&&(salvo[0].delay??Infinity)<=.14){
        started=true;p.invuln=0;
        if(jump)pass=i;
      }
      a.step(1/60,i===pass?{held:jumpInput,pressed:jumpInput}:
        i-pass<=8?{held:jumpInput,pressed:idle.pressed}:idle);
    }
    expect(started).toBe(true);
    return {lost:hp-p.hp,jumps:p.jumps};
  }
  expect(play(false).lost).toBeGreaterThan(0);
  expect(play(true)).toEqual({lost:0,jumps:1});
});

it('mixes routes without repeating a finale on consecutive casts',()=>{
  expect([0,.42,.89].map(roll=>chooseLoomPattern(undefined,roll))).toEqual(['jump','left','right']);
  let last:ReturnType<typeof chooseLoomPattern>|undefined;
  for(const roll of [0,.82,.39,.39,.39,.66,.99,0]){
    const next=chooseLoomPattern(last,roll);
    expect(next).not.toBe(last);last=next;
  }
});

it('aims a mirrored fan with a clearly open ground flank',()=>{
  const floor=450,room=[0,840] as const;
  for(const open of [-1,1] as const){
    const aim=420;
    const fan=loomFlank(room,floor,aim,open);
    const hurt=(x:number,feet:number)=>({x:x-10,y:feet-40,w:20,h:40});
    expect(fan).toHaveLength(7);
    expect(fan.some(h=>h.hits(hurt(aim,floor)))).toBe(true);
    expect(fan.some(h=>h.hits(hurt(aim,floor-58)))).toBe(true);
    expect(fan.some(h=>h.hits(hurt(aim+open*100,floor)))).toBe(false);
  }
});

it('catches the old jump timing in a cross fan, but lets either foot route work',()=>{
  function evade(roll:number,move:'left'|'right'|'jump'){
    const {a,b,p}=spider(.6,roll),start=p.cx;
    const keys=new Set([move]);
    p.invuln=300;p.hp=p.maxHp;b.begin('threads');
    let pass=-Infinity,checked=false;
    for(let i=0;i<480&&b.script;i++){
      const salvo=a.hazards.filter(h=>h.thread&&(h.delay??0)>0);
      if(!checked&&salvo.length===7&&(salvo[0].delay??Infinity)<=(move==='jump'?.14:.90)){
        checked=true;p.invuln=0;pass=i;
      }
      const moving=move==='jump'?i>=pass&&i-pass<=8:i>=pass&&Math.abs(p.cx-start)<106&&i-pass<42;
      a.step(1/60,{held:moving?keys:idle.held,pressed:i===pass?keys:idle.pressed});
    }
    expect(checked).toBe(true);
    return p.maxHp-p.hp;
  }
  expect(evade(.45,'jump')).toBeGreaterThan(0);
  expect(evade(.9,'jump')).toBeGreaterThan(0);
  expect(evade(.45,'left')).toBe(0);
  expect(evade(.9,'right')).toBe(0);
});
