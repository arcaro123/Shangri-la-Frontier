import {describe,expect,it} from 'vitest';
import {guardianArms,guardianArt} from '../src/weapons/guardian-arms';
import {stormNeedleArt,stormNeedleId} from '../src/weapons/storm-needle';

describe('Special-weapon portraits',()=>{
  it('creates a consistent 64px atlas footprint with distinct hand art and portraits',()=>{
    const weapons=[...guardianArms.map(d=>d.id),stormNeedleId];
    const held=new Set<string>(),portraits=new Set<string>();
    for(const id of weapons){
      const resolve=id===stormNeedleId?stormNeedleArt:guardianArt;
      const hand=resolve('weapon_'+id)!,portrait=resolve('hud-weapon_'+id)!;
      expect(hand).not.toEqual(portrait);
      for(const img of [hand,portrait]){
        expect(decodeURIComponent(img)).toContain('width="64" height="64" viewBox="0 0 64 64"');
      }
      held.add(hand);portraits.add(portrait);
    }
    expect(held.size).toBe(10);
    expect(portraits.size).toBe(10);
  });
  it('does not shadow the inventory art of other weapons',()=>{
    expect(guardianArt('hud-weapon_bacul_foc')).toBeUndefined();
    expect(stormNeedleArt('weapon_bacul_foc')).toBeUndefined();
  });
});
