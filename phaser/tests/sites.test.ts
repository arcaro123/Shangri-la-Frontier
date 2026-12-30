import {describe,expect,it} from 'vitest';
import type {Arena} from '../src/world/arena';
import type {Region} from '../src/world/region';
import {Sites,type Site} from '../src/world/sites';

const dt=1/60;
// biome_dynamic.tick, stationary player, 2 s initial delay, ranks 0 and 4.
// The installed clock subtracts dt rather than rounding durations to frames.
const cases=[
  ['coves',2,5,8,.78,24,[121,242,543,1024,1564],[121,242,618,1099,1639]],
  ['mines',2.4,4,9,.65,38,[121,266,507,1047,1587],[121,266,567,1107,1647]],
  ['panta',3,7,8,.63,30,[121,302,723,1204,1744],[121,302,827,1308,1848]],
  ['gel',2.5,6,8,.69,30,[121,272,633,1114,1654],[121,272,723,1204,1744]],
  ['cristall',2.5,6,9,.75,35,[121,272,633,1173,1713],[121,272,723,1263,1803]],
  ['tron',3,5,8,.72,40,[121,302,603,1084,1624],[121,302,678,1159,1699]],
  ['fortalesa',2.8,5,9,.74,34,[121,290,591,1131,1671],[121,290,666,1206,1746]],
  ['cripta',3,6,8,.70,34,[121,302,663,1144,1684],[121,302,753,1234,1774]],
] as const;

function setup(index=0,fracture=0){
  const [theme,warning,active,open,slow,reward]=cases[index];
  const base:Site={x:100,y:320,theme,warning,active,open,slow,reward,name:'test',delay:2,key:'0',color:[1,2,3]};
  const r={sites:[base,{...base,x:900,key:'1'},{...base,x:1600,key:'2'}]} as unknown as Region;
  const sites=new Sites(r,fracture);
  const a={p:{cx:100,cy:288,roll:0,hp:100},tiles:{clear:()=>true}} as unknown as Arena;
  return {a,sites,base,s:sites.states[0]};
}

describe('Local biome effects',()=>{
  for(const [index,row] of cases.entries())it(row[0]+' matches the five native phase transitions at both ranks',()=>{
    for(const fracture of [0,4]){
      const {a,sites,base,s}=setup(index,fracture);
      expect(sites.states).toHaveLength(fracture?3:2);
      const changes:number[]=[],rewards:number[]=[];
      for(let tick=1;tick<=3400;tick++){
        const phase=s.phase,result=sites.step(a,dt,false);
        if(phase!==s.phase){
          changes.push(tick);
          expect(result.speed).toBe(s.phase==='active'?base.slow:1);
        }
        if(result.reward)rewards.push(result.reward);
      }
      expect(changes.slice(0,5)).toEqual(row[fracture?7:6]);
      expect(rewards).toEqual([base.reward]);
      expect(base.delay).toBe(2);
      expect(sites.states[1].phase).toBe('dormant');
    }
  });

  it('distinguishes a paused encounter from an active site left behind',()=>{
    const {a,sites,s}=setup();
    s.phase='active';s.t=1;
    expect(sites.step(a,dt,true).speed).toBe(1);
    expect(s.t).toBe(1);
    a.p.hp=0;
    sites.step(a,dt,false);
    expect(s.t).toBe(1);
    a.p.hp=100;a.p.roll=.2;
    expect(sites.step(a,dt,false).speed).toBe(1);
    a.p.roll=0;
    for(const [x,y] of [[168,288],[100,372]]){
      Object.assign(a.p,{cx:x,cy:y});
      expect(sites.step(a,dt,false).speed).toBe(1);
    }
    expect(s.t).toBeLessThan(1);
    sites.step(a,1,false);
    expect(s.phase).toBe('open');
    expect(s.claimed).toBe(false);
    Object.assign(a.p,{cx:140,cy:288});
    expect(sites.step(a,dt,false).reward).toBeUndefined();
    Object.assign(a.p,{cx:139});
    expect(sites.step(a,dt,false).reward).toBe(24);
    expect(sites.step(a,dt,false).reward).toBeUndefined();
  });
});
