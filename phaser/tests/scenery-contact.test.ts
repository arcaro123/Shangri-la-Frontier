import {expect,it} from 'vitest';
import {contactInks,paintContact,sceneryContact} from '../src/rendering/scenery-contact';
import {terrainColors} from '../src/rendering/terrain-colors';

it('clips foot and ceiling marks to exposed hard terrain without adding a ledge line',()=>{
  const r={theme:'mines',grid:['##..','....','....','##..']},w:number[][]=[];
  const old=r.grid.slice();
  const g={fillStyle:()=>g,fillRect:(...a:number[])=>{w.push(a);return g}};
  const foot=sceneryContact(r,48,96,'floor');
  expect([foot.left,foot.right]).toEqual([2,62]);
  paintContact(g,foot,56,28);
  expect(w.length).toBeGreaterThan(5);
  expect(w.every(a=>a[0]>=2&&a[0]+a[2]<=62&&a[2]<=11&&a[1]<=96)).toBe(true);
  w.length=0;
  const roof=sceneryContact(r,48,32,'roof');
  paintContact(g,roof,48,21);
  expect(w.length).toBeGreaterThan(5);expect(w.every(a=>a[1]>=32&&a[0]+a[2]<=62)).toBe(true);
  w.length=0;
  paintContact(g,sceneryContact(r,82,96,'floor'),82,16);
  expect(w).toHaveLength(0);expect(r.grid).toEqual(old);
});
it('borrows the actual wall palette and receives only nearby unblocked torch light',()=>{
  const r={theme:'mines',grid:['#####','.....','.....','#####'],torches:[[3,2]] as [number,number][]};
  const light=sceneryContact(r,81,96,'floor');
  expect(light.palette).toBe(terrainColors('mines'));expect(light.light).toBeGreaterThan(.6);
  const c=[0x302b28,0x514539,0x71664d,0xa1815e] as const;
  const hidden={...r,grid:['#####','.....','..#..','#####']};
  const dark=sceneryContact(hidden,49,96,'floor');
  expect(dark.light).toBe(0);
  expect(contactInks(c,light)).not.toEqual(contactInks(c,dark));
});
