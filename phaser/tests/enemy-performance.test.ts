import {describe,expect,it} from 'vitest';
import {enemyPerformance} from '../src/rendering/enemy-performance';
import type {AttackTell,TellKind,TellPhase} from '../src/enemies/tells';
const pose=(kind:TellKind,phase:TellPhase,progress:number,face=1):AttackTell=>({kind,phase,progress,face,intensity:1});
const neutral={x:0,y:0,sx:1,sy:1};

describe('bound enemy presentation',()=>{
  it('mirrors the planted brace without lifting the feet or changing combat state',()=>{
    for(const kind of ['strike','shot','slam','charge','leap','spell','heal','dive','drop'] as const){
      const a=pose(kind,'prepare',.84),b={...a,face:-1};
      const l=enemyPerformance(a,true,false),r=enemyPerformance(b,true,false);
      expect(Math.abs(l.x+r.x)).toBeLessThan(.0001);
      expect(l.y).toBe(0);
      expect(l.sx).toBeCloseTo(r.sx);
      expect(l.sy).toBeCloseTo(r.sy);
      expect(Math.abs(l.x)).toBeLessThanOrEqual(3);
      expect(a).toEqual(pose(kind,'prepare',.84));
    }
  });
  it('keeps quiet neutral and distinguishes brace, release and recovery',()=>{
    const a=pose('charge','prepare',1),b=pose('charge','active',0),c=pose('charge','recover',1);
    expect(enemyPerformance(a,true,true)).toEqual(neutral);
    expect(enemyPerformance(null,true,false)).toEqual(neutral);
    expect(enemyPerformance(a,true,false).x).toBeLessThan(-2);
    expect(enemyPerformance(b,true,false).x).toBeGreaterThan(0);
    expect(enemyPerformance(c,true,false)).toEqual(neutral);
    expect(enemyPerformance(pose('drop','active',0),false,false).y).toBeGreaterThan(0);
  });
});
