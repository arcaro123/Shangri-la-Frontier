import {readFileSync} from 'node:fs';
import {describe,expect,it,vi} from 'vitest';
import {challenge} from '../src/bosses/challenge';
import type {Director} from '../src/bosses/director';
import type {Fixture} from '../src/core/types';
import {Arena} from '../src/world/arena';

const f=JSON.parse(readFileSync('phaser-audit/fixture.json','utf8')) as Fixture;
const dt=1/60;
function fight(kind:string){
  const a=new Arena(challenge(f,kind,1));
  const b=a.director!;
  b.e.time=0;b.e.x=400-b.e.w/2;
  a.p.x=165-a.p.w/2;a.p.y=264-a.p.h/2;
  return b;
}

// Isolate the installed Boss.ai script clock from movement and shot collisions.
function advance(b:Director,ticks=1){
  for(let i=0;i<ticks;i++){
    b.e.time+=dt;
    b.tickScript(dt);
  }
}

describe('Arcane guardian scripts',()=>{
  it('reproduces the ghost hover and stationary mage idle over 40 native steps',()=>{
    const ghost=fight('GhostBoss'),mage=fight('ArchMage');
    for(let i=0;i<40;i++){ghost.step(dt);mage.step(dt)}
    expect(ghost.e.cx).toBeCloseTo(301.081127511878,7);
    expect(ghost.e.cy).toBeCloseTo(126.310362271182,7);
    expect([mage.e.cx,mage.e.cy,mage.e.vx]).toEqual([400,249,0]);
    expect([ghost.e.face,mage.e.face]).toEqual([-1,-1]);
  });

  // One-based ticks observed in the patched Python with hp = max_hp / 2.
  const cases=[
    ['GhostBoss','ring',.6,[37,73],24,0,128],
    ['GhostBoss','dash',.52,[33,120],0,0,195],
    ['GhostBoss','vanish',0,[49,77,105],9,25,152],
    ['ArchMage','barrage',.56,[35,69,103],15,168,199],
    ['ArchMage','ring',.6,[37,73],28,140,171],
    ['ArchMage','summon',.7,[43],0,109,140],
    ['ArchMage','blink',0,[],0,19,50]
  ] as const;
  for(const [kind,key,tell,cues,count,fade,end] of cases)it(kind+' '+key+' follows native timing',()=>{
    const b=fight(kind),events:number[]=[];
    b.e.hp=b.e.maxHp/2;
    b.begin(key);
    let hidden=0,tick=0;
    while(b.script&&tick<240){
      tick++;
      advance(b);
      if(tick===1)expect(b.tele).toBe(tell);
      if(!b.alpha&&!hidden)hidden=tick;
      if(b.a.cues.length)events.push(tick);
      b.a.cues.length=0;
    }
    expect(events).toEqual(cues);
    expect(b.a.shots.filter(s=>s.active)).toHaveLength(count);
    expect(hidden).toBe(fade);
    expect(b.alpha).toBe(255);
    expect(tick).toBe(end);
    expect(b.idle).toBe(kind==='GhostBoss' ? .72 : .8);
  });

  it('chooses the ring density at release and offsets the second wave by half a sector',()=>{
    const b=fight('GhostBoss');
    b.begin('ring');
    advance(b,36);
    b.e.hp=b.e.maxHp*.49;
    advance(b,37);
    const shots=b.a.shots.filter(s=>s.active);
    expect(shots).toHaveLength(32);
    expect(shots[0]).toMatchObject({vx:210,vy:0,w:18,h:18,color:[150,190,255],hostile:true});
    expect(Math.atan2(shots[16].vy,shots[16].vx)).toBeCloseTo(Math.PI/16);
  });

  it('stops a dash on impact and retargets the next one after its warning',()=>{
    const b=fight('GhostBoss'),e=b.e;
    b.begin('dash');
    advance(b,33);
    expect(Math.hypot(e.vx,e.vy)).toBeCloseTo(560);
    expect(e.vx).toBeLessThan(0);
    e.hitCeiling=true;
    advance(b);
    expect([e.vx,e.vy]).toEqual([0,0]);
    e.hitCeiling=false;
    b.a.p.x=500;
    advance(b,45);
    expect(e.vx).toBeGreaterThan(0);
    expect(e.state).toBe('idle');
  });

  it('clamps the ghost teleport and aims each new fan at the moving player',()=>{
    const b=fight('GhostBoss');
    vi.spyOn(b,'random').mockReturnValue(0);
    b.begin('vanish');
    advance(b,25);
    expect([b.e.cx,b.e.y,b.alpha]).toEqual([96,b.floor-200,0]);
    advance(b,24);
    expect(b.a.shots[1].vx).toBeGreaterThan(0);
    b.a.p.x=0;
    advance(b,28);
    expect(b.a.shots[4].vx).toBeLessThan(0);
    expect(b.a.shots[4]).toMatchObject({w:16,h:16,color:[190,215,255]});
  });

  it('leaves the mage in place after eight failed blink destinations',()=>{
    const b=fight('ArchMage'),range=vi.spyOn(b,'range').mockReturnValue(b.a.p.cx+160);
    b.begin('blink');
    advance(b,19);
    expect(range).toHaveBeenCalledTimes(8);
    expect(b.e.cx).toBe(400);
    range.mockReturnValue(520);
    advance(b,31);
    b.begin('blink');
    advance(b,19);
    expect([b.e.cx,b.e.y+b.e.h,b.alpha]).toEqual([520,b.floor,0]);
  });

  it('summons pairs of small bats while fewer than three of its own are alive',()=>{
    const b=fight('ArchMage'),a=b.a;
    function summon(){
      b.begin('summon');
      advance(b,42);
      a.step(dt,{held:new Set(),pressed:new Set()});
      return a.enemies.filter(e=>!e.dead&&e.summoner===b.e);
    }
    const first=summon();
    expect(first.map(e=>e.cx)).toEqual([330,470]);
    for(const e of first){
      expect(e.spec).toMatchObject({sheet:'bat',size:'petit',boss:false});
      expect(e.y+e.h).toBeCloseTo(b.e.cy-18);
    }
    expect(summon()).toHaveLength(4);
    first[0].enter('dead',.8);
    expect(summon()).toHaveLength(3);
    first[1].enter('dead',.8);
    expect(summon()).toHaveLength(4);
  });
});
