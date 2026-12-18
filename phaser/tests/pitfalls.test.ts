import {readFileSync} from 'node:fs';
import {describe,expect,it,vi} from 'vitest';
import type {Fixture} from '../src/core/types';
import {Arena} from '../src/world/arena';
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
  return {a,hazards,put,tick,p:a.p};
}

describe('Generated biome traps',()=>{
  // Reference contact intervals sampled from entities.py with a stationary
  // player, phase=0 and dt=1/60. Keep fractional-time boundaries intact.
  for(const [id,dmg,intervals] of [
    ['spikes',1.5,[[145,181],[325,361],[505,540]]],
    ['fire',1.8,[[211,265],[475,528]]]
  ] as const)it(id+' attempts contact on the native frames',()=>{
    const {p,tick}=setup([{kind:'trap',id,x:198,y:288}]);
    const hit=vi.spyOn(p,'damage').mockReturnValue(false);
    const actual:number[]=[];
    for(let i=1;i<=541;i++){
      tick();
      if(hit.mock.calls.length){
        actual.push(i);expect(hit).toHaveBeenCalledWith(dmg,198);
        hit.mockClear();
      }
    }
    expect(actual).toEqual(intervals.flatMap(([l,r])=>Array.from({length:r-l},(_,i)=>l+i)));
  });

  it('pauses distant traps, retains authored offsets and respects player invulnerability',()=>{
    const {hazards,tick,a,p}=setup([{kind:'trap',id:'fire',x:192,y:288,phase:3.6}]);
    p.x+=700;tick(50);
    expect(hazards.traps[0].t).toBe(3.6);
    p.x-=700;tick(4);
    expect(p.hp).toBeCloseTo(p.maxHp-1.8*base.unit);
    expect(a.cues).toEqual(['hurt']);
    expect(a.labels[0].text).toBe('-21');
  });

  it('respects the exact horizontal boundary of a spike plate',()=>{
    const {p,tick}=setup([{kind:'trap',id:'spikes',x:192,y:288,phase:2.5}]);
    p.x=192+14-3;
    tick();expect(p.hp).toBe(p.maxHp);
    p.x-=.1;
    tick();expect(p.hp).toBe(p.maxHp-1.5*base.unit);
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
