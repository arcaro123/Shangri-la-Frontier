import {expect,it} from 'vitest';
import {miniCenter,miniPin} from '../src/ui/minimap-layout';

it('keeps the player, door and hoist distinct even when they share one tile',()=>{
  const anchor:[number,number]=[72,32];
  const gate=miniPin(anchor,[miniCenter],true)!;
  const hoist=miniPin(anchor,[miniCenter,gate],true)!;
  expect(gate).toEqual([65,32]);
  expect(hoist).toEqual([72,25]);
  expect(miniPin(anchor,[miniCenter,gate,hoist],false)).toBeUndefined();
});
it('does not draw a gate over the minimap frame',()=>{
  expect(miniPin([3,2],[],true)).toEqual([4,4]);
  expect(miniPin([145,64],[],true)).toEqual([143,62]);
});
