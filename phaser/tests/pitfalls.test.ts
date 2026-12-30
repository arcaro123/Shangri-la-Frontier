import {readFileSync} from 'node:fs';
import {describe,expect,it} from 'vitest';
import type {Fixture} from '../src/core/types';
import {Arena} from '../src/world/arena';
import {stepProjectiles} from '../src/combat/projectiles';
import {Expedition} from '../src/world/expedition';
import {Enemy} from '../src/enemies/enemy';
import {Pitfalls} from '../src/world/pitfalls';
import type {Landmark,Region} from '../src/world/region';

const base=JSON.parse(readFileSync('phaser-audit/fixture.json','utf8')) as Fixture;
const dt=1/60;

function setup(objects:Landmark[]=[]){
  const grid=Array.from({length:12},(_,i)=>(i>=9?'#':'.').repeat(40));
  const region:Region={id:0,seed:31749,name:'Test',theme:'coves',w:40,h:grid.length,grid,
    start:[192,288],portal:[960,288],next:[],lifts:[],secrets:[],main:[],points:{},edges:[],
    objects,enemies:[],torches:[],decor:[]};
  const a=new Arena({...base,actors:[],grid,player:{...base.player,x:180,y:244}});
  const hazards=new Pitfalls(region);
  function put(x:number,y:number,ch:string){grid[y]=grid[y].slice(0,x)+ch+grid[y].slice(x+1)}
  function tick(n=1){for(let i=0;i<n;i++)hazards.step(a,dt)}
  return {a,hazards,put,tick,p:a.p,region};
}

describe('Generated biome traps',()=>{
  it('does not deploy from monster proximity alone; it warns, hits both, and rearms',()=>{
    const {p,tick,a,hazards}=setup([{kind:'trap',id:'spikes',x:198,y:288}]);
    const e=new Enemy({...base.actors[0],x:184,y:244,h:44,w:30,id:'trap-test',boss:false},31749);
    a.enemies.push(e);
    const hp=e.hp;
    const plate=hazards.traps[0];
    p.x=317;tick(300);
    expect(plate.phase).toBe('ready');expect(a.cues).toEqual([]);expect(e.hp).toBe(hp);
    p.x=184;tick();
    expect(plate.phase).toBe('warning');expect(a.cues).toEqual(['trap_warning']);
    tick(26);expect(e.hp).toBe(hp);expect(p.hp).toBe(p.maxHp);
    tick(4);
    expect(plate.phase).toBe('active');
    expect(e.hp).toBeLessThan(hp);expect(p.hp).toBeCloseTo(p.maxHp-1.5*base.unit);
    const once=e.hp;tick(20);expect(e.hp).toBe(once);
    p.x=317;tick(120);expect(plate.phase).toBe('ready');
    p.x=184;tick();expect(plate.phase).toBe('warning');
  });

  it('uses the exact arm height and plate width for collision',()=>{
    const {p,tick,hazards}=setup([{kind:'trap',id:'spikes',x:192,y:288}]);
    p.x=192+14-3;
    hazards.traps[0].phase='active';
    tick();expect(p.hp).toBe(p.maxHp);
    p.x-=.1;
    tick();expect(p.hp).toBe(p.maxHp-1.5*base.unit);
  });

  it('cannot arm a dart with just a monster, but an armed dart can fire after the player leaves',()=>{
    const {a,p,tick}=setup([{kind:'trap',id:'dart',x:96,y:288,dir:1}]);
    const e=new Enemy({...base.actors[0],x:184,y:244,w:30,h:44,id:'trap-dart-target',boss:false},31749);
    a.enemies.push(e);
    p.x=59;tick(212);expect(a.cues).toEqual([]);
    p.x=184;tick();expect(a.cues).toEqual(['trap_warning']);
    p.x=59;tick(42);expect(a.cues).toEqual(['trap_warning','shoot']);
    const hp=e.hp;
    for(let i=0;i<30;i++)stepProjectiles(a,dt);
    expect(e.hp).toBeLessThan(hp);
  });

  it('saves trap-only kills without embers, while a player-assisted kill gets normal credit',()=>{
    const {region}=setup(),run=new Expedition({...base,actors:[],grid:region.grid},region),a=run.arena;
    const enemy=(id:string)=>new Enemy({...base.actors[0],x:191,y:244,w:28,h:44,id,boss:false,cells:10},31749);
    const e=enemy('direct'),assisted=enemy('assisted'),credits:([string,boolean|undefined])[]=[];
    const original=a.onKill;
    a.onKill=(victim,uncredited)=>{original?.(victim,uncredited);credits.push([victim.spec.id,uncredited])};
    a.enemies.push(e);
    const box={x:170,y:240,w:94,h:48};
    a.sceneryHit(box,99999,200,270);
    expect(e.dead).toBe(true);
    expect(run.rewards.defeated.has('direct')).toBe(true);
    expect(run.rewards.drops).toHaveLength(0);
    a.enemies.push(assisted);
    a.hit(assisted,1,1,0,['guard_break']);
    a.sceneryHit(box,99999,200,270);
    expect(run.rewards.drops).toMatchObject([{value:10}]);
    expect(credits).toEqual([['direct',true],['assisted',false]]);
  });

  it('launches native arrows on the 211th and 422nd ticks after warning',()=>{
    const {tick,a}=setup([{kind:'trap',id:'dart',x:96,y:288,dir:1}]);
    const events:[number,string][]=[];
    for(let i=1;i<=540;i++){
      tick();
      for(const cue of a.cues.splice(0))events.push([i,cue]);
    }
    expect(events).toEqual([[169,'trap_warning'],[211,'shoot'],[380,'trap_warning'],[422,'shoot']]);
    const shots=a.shots.filter(s=>s.active);
    expect(shots).toHaveLength(2);
    expect(shots[0]).toMatchObject({kind:'arrow',x:109,y:260,vx:350,vy:0,w:18,h:8,dmg:1.4,
      hostile:true,life:2,color:[215,215,235]});
  });

  it('checks sight at both ends of a dart warning and restarts the cooldown on a miss',()=>{
    const {a,tick,put,p}=setup([{kind:'trap',id:'dart',x:320,y:288,dir:-1}]);
    p.x=400;tick(200);
    expect(a.cues).toEqual([]);
    p.x=180;tick();
    expect(a.cues).toEqual(['trap_warning']);
    put(8,8,'#');tick(42);
    expect(a.shots.some(s=>s.active)).toBe(false);
    put(8,8,'.');tick(168);
    expect(a.cues).toHaveLength(1);
    tick(43);
    expect(a.shots[0].vx).toBe(-350);
  });

  it('returns to the last stable ledge when the lower body enters a spike pit',()=>{
    const {tick,put,p}=setup();
    p.x=230;tick();
    p.x=372;
    put(12,9,'S');tick();
    p.ground=false;p.y+=1;tick();
    expect(p.hp).toBe(p.maxHp);
    p.y+=.1;tick();
    expect([p.x,p.y,p.prevX,p.prevY]).toEqual([230,244,230,244]);
    expect(p.hp).toBe(p.maxHp-2*base.unit);
    expect([p.vx,p.vy,p.invuln]).toEqual([0,0,1]);
  });

  it('recovers even when a roll blocks damage on the first step',()=>{
    const {tick,put,p,a}=setup();
    put(12,9,'S');p.roll=.1;p.x=372;p.y=249;
    tick();
    expect([p.cx,p.y+p.h]).toEqual([192,288]);
    expect(p.hp).toBe(p.maxHp);
    expect(a.cues).toEqual([]);
  });
});
