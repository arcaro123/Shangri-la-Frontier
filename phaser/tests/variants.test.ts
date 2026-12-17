import {readFileSync} from 'node:fs';
import {describe,expect,it} from 'vitest';
import type {Fixture} from '../src/core/types';
import {Enemy} from '../src/enemies/enemy';
import {ascensionHealth,rareArcher,variantTick,wardActive} from '../src/enemies/variants';
import {Tiles} from '../src/physics/tiles';
import {Player} from '../src/player/player';

const f=JSON.parse(readFileSync('phaser-audit/fixture.json','utf8')) as Fixture;
const dt=1/60;
function enemy(kind?:number){
  const source=f.actors.find(e=>e.sheet==='archer')!;
  const e=new Enemy({...source,hp:50,maxHp:100,vulnerability:1.5,cool:1});
  e.ascension=kind;
  return e;
}
function advance(e:Enemy,ticks:number){
  for(let i=0;i<ticks;i++)variantTick(e,dt);
}

// Snapshots from ascension.factors and variant_tick in the assembled game.
// Isolate the extra work done by the wrapper before the normal update.
describe('Act II variants',()=>{
  it('scales HP independently of the damage multiplier, with tier limits',()=>{
    const second=[1.10,1.19175,1.2753,1.3737,1.4632];
    expect([0,1,2,3,4].map(t=>ascensionHealth(t,false))).toEqual([1,1.05,1.09,1.14,1.18]);
    second.forEach((value,i)=>expect(ascensionHealth(i,true)).toBeCloseTo(value,10));
    expect(ascensionHealth(-1,false)).toBe(1);
    expect(ascensionHealth(5,false)).toBe(1.18);
  });
  it('reduces stun or cooldown on the world clock without making them negative',()=>{
    const a=enemy(0),b=enemy(1);
    a.stun=b.stun=.6;
    a.slow=b.slow=1.8;
    advance(a,60);advance(b,60);
    expect(a.stun).toBeCloseTo(.3,10);expect(a.cool).toBe(1);
    expect(b.stun).toBe(.6);expect(b.cool).toBeCloseTo(.7,10);
    advance(a,180);advance(b,180);
    expect([a.stun,b.cool]).toEqual([0,0]);
  });
  it('restores base vulnerability between crystal wards without compounding',()=>{
    const e=enemy(2);
    advance(e,96);
    expect(wardActive(e)).toBe(true);
    expect(e.vulnerability).toBeCloseTo(.87,10);
    advance(e,1);
    expect(wardActive(e)).toBe(false);expect(e.vulnerability).toBe(1.5);
    advance(e,143);
    expect(wardActive(e)).toBe(false);
    advance(e,1);
    expect(wardActive(e)).toBe(true);expect(e.vulnerability).toBeCloseTo(.87,10);
  });
  it('regenerates up to 24% over a lifetime, pausing while hit',()=>{
    const e=enemy(3);
    e.flash=.12;
    advance(e,60);expect(e.hp).toBe(50);
    e.flash=0;
    advance(e,60);expect(e.hp).toBeCloseTo(51.5,10);
    advance(e,1390);expect(e.hp).toBeCloseTo(74,10);
    e.hp=30;
    advance(e,240);expect(e.hp).toBeCloseTo(30,10);
  });
  it('clips healing at max HP, keeping the unspent reserve per actor',()=>{
    const e=enemy(3),other=enemy(3);
    e.hp=99;
    advance(e,100);
    expect(e.hp).toBe(100);
    e.hp=10;
    advance(e,1200);advance(other,1200);
    expect(e.hp).toBeCloseTo(33,10);expect(other.hp).toBeCloseTo(74,10);
    e.hp=0;advance(e,10);expect(e.hp).toBe(0);
  });
});

const floor=new Tiles(['....................','....................','....................','####################'],32);
const player={cx:360,cy:72};
function archer(){
  const e=enemy();
  Object.assign(e,{variant:'archer',x:150,y:96-e.h,ground:true,face:1,time:0,shotAt:0,shotFace:1,vx:12});
  return e;
}

describe('Arquer de la boira',()=>{
  it('holds the release pose and retreats once for each shot',()=>{
    // Native exceptional_enemies.archer at ticks 0, 25, 26, 64, 65 and 66.
    const e=archer();
    const track=[];
    for(let i=0;i<=66;i++){
      e.time=i*dt;
      const handled=rareArcher(e,player,floor,dt);
      if([0,25,26,64,65,66].includes(i))track.push([e.state,e.vx,handled]);
    }
    expect(track).toEqual([
      ['idle',0,true],['idle',0,true],['n3_reposition',-95,true],
      ['n3_reposition',-95,true],['idle',0,true],['idle',0,false]
    ]);
    e.shotAt=e.time;e.face=-1;e.time+=.45;
    expect(rareArcher(e,player,floor,dt)).toBe(true);
    expect(e.vx).toBe(95);
  });
  it('consumes the retreat if there is no safe step behind the archer',()=>{
    const e=archer();e.time=.5;
    const edge=new Tiles([...floor.grid.slice(0,3),'####.###############'],32);
    expect(rareArcher(e,player,edge,dt)).toBe(false);
    expect(rareArcher(e,player,floor,dt)).toBe(false);
  });
  it('requires a visible player within both native ranges',()=>{
    const e=archer();e.time=.5;
    const wall=new Tiles(['.......#............','.......#............','.......#............',floor.grid[3]],32);
    expect(rareArcher(e,player,wall,dt)).toBe(false);
    e.shotAt=.05;
    expect(rareArcher(e,{cx:e.cx+420,cy:e.cy},floor,dt)).toBe(false);
    e.shotAt=.07;
    expect(rareArcher(e,{cx:e.cx,cy:e.cy+120},floor,dt)).toBe(false);
  });
  it.each([{blind:1},{stun:.3},{ground:false}])('interrupts a retreat under %o',change=>{
    const e=archer();e.time=.5;
    expect(rareArcher(e,player,floor,dt)).toBe(true);
    Object.assign(e,change);
    expect(rareArcher(e,player,floor,dt)).toBe(true);
    expect([e.state,e.vx]).toEqual(['idle',0]);
  });
  it('does not replace a normal archer or a cancelled tell',()=>{
    const e=archer();e.time=.5;e.shotAt=-Infinity;
    expect(rareArcher(e,player,floor,dt)).toBe(false);
    e.shotAt=0;e.variant=undefined;
    expect(rareArcher(e,player,floor,dt)).toBe(false);
  });
});

describe('Variant timing in the normal enemy update',()=>{
  function target(){
    const p=new Player(f,f.player);
    p.x=340;p.y=96-p.h;p.ground=true;
    return p;
  }
  it('uses the unslowed step for the extra cooldown reduction',()=>{
    const e=enemy(1),p=target();
    e.slow=1.8;e.x=150;e.y=96-e.h;e.ground=true;
    for(let i=0;i<60;i++)e.step(dt,p,f,floor,()=>{},false);
    expect(e.cool).toBeCloseTo(.25,10);
    expect(e.slow).toBeCloseTo(.8,10);
  });
  it('connects the actual launch to one retreat without firing twice',()=>{
    const e=archer(),p=target();
    e.shotAt=-Infinity;e.cool=0;e.vx=0;
    let fired=0;
    const step=()=>e.step(dt,p,f,floor,()=>{fired++},true);
    for(let i=0;i<60&&!fired;i++)step();
    expect(fired).toBe(1);
    const start=e.x;
    for(let i=0;i<25;i++)step();
    expect(e.x).toBeCloseTo(start,10);
    step();
    expect(e.state).toBe('n3_reposition');
    expect(e.vx).toBe(-95);
    for(let i=0;i<39;i++)step();
    expect(e.state).toBe('idle');
    expect(e.x).toBeCloseTo(start-39*95*dt,8);
    expect(fired).toBe(1);
  });
});
