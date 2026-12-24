import {expect,it} from 'vitest';
import {pixelSilhouette,readableRelief,sceneryLuma} from '../src/rendering/decor-readability';
import {terrainColors} from '../src/rendering/terrain-colors';
import {biomeDecor} from '../src/rendering/biome-decor-art';
import {stoneMix} from '../src/rendering/world-material';

it('separates static relief from the local wall at its paint opacity without using luminous pickup values',()=>{
  for(const [theme,set] of Object.entries(biomeDecor)){
    const c=terrainColors(theme),pocket=stoneMix(c.shade,c.wall,.43);
    for(const material of ['bones','statue','cart','crystal','grate','water'] as const){
      const ink=readableRelief(set.ink,pocket,theme,material);
      expect(sceneryLuma(ink[0])).toBeLessThan(sceneryLuma(pocket));
      expect(sceneryLuma(stoneMix(pocket,ink[1],.78))-sceneryLuma(pocket)).toBeGreaterThan(material==='water'?18:31);
      expect(sceneryLuma(stoneMix(pocket,ink[2],.70))-sceneryLuma(pocket)).toBeGreaterThan(material==='water'?26:40);
      expect(sceneryLuma(ink[3])).toBeLessThanOrEqual(164);
    }
    expect(readableRelief(set.ink,pocket,theme,'bones')).not.toEqual(readableRelief(set.ink,pocket,theme,'crystal'));
  }
});
it('adds a real silhouette without bleeding diagonally across empty corners',()=>{
  const shape=pixelSilhouette(['.2.','232','.2.']);
  expect(shape.outline.some(p=>p.x===-1&&p.y===1)).toBe(true);
  expect(shape.outline.some(p=>p.x===-1&&p.y===-1)).toBe(false);
  expect(shape.outline).toHaveLength(8);
  expect(shape.rim.every(p=>p.x>=0&&p.x<=2)).toBe(true);
});
