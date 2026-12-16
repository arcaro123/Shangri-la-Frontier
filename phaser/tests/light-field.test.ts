import {describe,it,expect} from 'vitest';
import {ambientRGB} from '../src/rendering/light-field';
import type {Fixture} from '../src/core/types';
const base:Fixture['lightBase']={initial:[100,160,230],target:[188,192,200]};
describe('Native low-detail ambient transition',()=>{
  it('uses the original starting channels and converges to the target',()=>{
    expect(ambientRGB(base,0)).toEqual(base.initial);
    expect(ambientRGB(base,600)).toEqual(base.target);
  });
  it('matches iterative native blend for 600 fixed rendering steps',()=>{
    const current=[...base.initial];
    for(let i=1;i<=600;i++){
      for(let j=0;j<3;j++)current[j]+=(base.target[j]-current[j])*.075;
      expect(ambientRGB(base,i)).toEqual(current.map(Math.round));
    }
  });
});
