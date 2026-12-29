import {describe,expect,it} from 'vitest';
import {weaponBar,weaponDifference,weaponScale} from '../src/ui/weapon-metrics';

describe('weapon swap meters',()=>{
  const incoming={damage:17.6,recovery:.18}, dagger={damage:9.9,recovery:.15}, orb={damage:64,recovery:.77};
  it('uses the same zero-based scale across all three cards',()=>{
    const scale=weaponScale([incoming,dagger,orb]);
    expect(scale).toEqual({damage:64,recovery:.77});
    expect(weaponBar(incoming.damage,scale.damage)).toBeCloseTo(27.5);
    expect(weaponBar(orb.recovery,scale.recovery)).toBe(100);
    expect(weaponBar(0,scale.damage)).toBe(0);
  });
  it('marks lower recovery as better but higher damage as better',()=>{
    expect(weaponDifference('damage',incoming,dagger)).toEqual({value:7.7,trend:'gain'});
    expect(weaponDifference('damage',incoming,orb)).toEqual({value:-46.4,trend:'loss'});
    expect(weaponDifference('recovery',incoming,dagger)).toEqual({value:.03,trend:'loss'});
    expect(weaponDifference('recovery',incoming,orb)).toEqual({value:-.59,trend:'gain'});
    expect(weaponDifference('recovery',incoming,incoming)).toEqual({value:0,trend:'same'});
  });
});
