import {expect,it} from 'vitest';
import {Tiles} from '../src/physics/tiles';
import {groundShadow} from '../src/rendering/ground-shadow';
const tiles=new Tiles([
  '####','....','....','....','....','....','..=.','....','####',
],32);
it('holds the shadow on the same floor as the actor rises and lands',()=>{
  const ground=groundShadow(tiles,45,256,true)!;
  const low=groundShadow(tiles,45,240,false)!;
  const high=groundShadow(tiles,45,152,false)!;
  expect([ground.y,low.y,high.y]).toEqual([255,255,255]);
  expect(ground.alpha).toBeGreaterThan(low.alpha);
  expect(low.alpha).toBeGreaterThan(high.alpha);
  expect(low.scale).toBeGreaterThan(high.scale);
});
it('finds a platform under the feet but never a deck that the actor is already below',()=>{
  const decks=[{left:34,right:77,y:176}];
  expect(groundShadow(tiles,45,140,false,decks)?.y).toBe(175);
  expect(groundShadow(tiles,45,181,false,decks)?.y).toBe(255);
  expect(groundShadow(tiles,80,155,false,decks)?.y).toBe(191);
  expect(groundShadow(tiles,45,45,false,decks)?.y).toBe(175);
  expect(groundShadow(tiles,45,45,false)).toBeUndefined();
});
