import {expect,it} from 'vitest';
import {daggerVertices} from '../src/rendering/thrown-dagger';
it('keeps the short blade and grip facing the trajectory in both directions',()=>{
  const s={x:100,y:100,life:.65,vy:0};
  const r=daggerVertices({...s,vx:700},true),l=daggerVertices({...s,vx:-700},true);
  expect(r.tip).toEqual([112,100]);expect(l.tip).toEqual([88,100]);
  expect(r.pommel).toEqual([90,100]);expect(l.pommel).toEqual([110,100]);
  expect(r.guardA).not.toEqual(r.guardB);
  const tipped=daggerVertices({...s,vx:700,vy:-40},false);
  expect(tipped.tip[0]).toBeGreaterThan(tipped.handle[0]);
});
