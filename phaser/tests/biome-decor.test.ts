import {readFileSync} from 'node:fs';
import {expect,it} from 'vitest';
import type Phaser from 'phaser';
import {TILE,compactLayout} from '../src/world/region';
import {generateRegion} from '../src/world/generation';
import {inSecret} from '../src/world/secret-room';
import {doorSettings} from '../src/rendering/living-scenery';
import {ceilingDetails} from '../src/rendering/ceiling-detail';
import {biomeDecor} from '../src/rendering/biome-decor-art';
import {BiomeFloorDetail,placeBiomeDecor,visibleBiomeDecor,DECOR_DEPTH,FLOOR_CAP,ROOF_CAP} from '../src/rendering/biome-decor';

const rules=JSON.parse(readFileSync('public/fixture/world/rules.json','utf8'));

it('owns 80 distinct legible miniatures: 8 on the ground and 2 hanging per biome',()=>{
  const sets=Object.values(biomeDecor);
  const pictures=new Set<string>(),names=new Set<string>();
  expect(sets.length).toBe(8);
  for(const set of sets){
    expect(set.art.filter(a=>a.side==='floor')).toHaveLength(8);
    expect(set.art.filter(a=>a.side==='roof')).toHaveLength(2);
    expect(new Set(set.ink).size).toBe(4);
    for(const art of set.art){
      expect(art.rows.join('')).toMatch(/^[.1234]+$/);
      expect(art.rows.some(row=>/[34]/.test(row))).toBe(true);
      expect(art.rows.every(row=>row.length<=14)).toBe(true);
      expect(art.rows.length).toBeLessThan(9);
      pictures.add(art.rows.join('/'));
      names.add(art.name);
    }
  }
  expect(pictures.size).toBe(80);expect(names.size).toBe(80);
});

it('places all ten types in each of the 16 maps across three seeds, anchored behind play',()=>{
  for(let id=0;id<8;id++)for(const v of [1,2] as const)for(const seed of [344,31749,31750]){
    const r=generateRegion(rules,id,seed,undefined,compactLayout(v)),before=r.grid.slice();
    const doors=doorSettings(r),roof=ceilingDetails(r,doors),spots=placeBiomeDecor(r,doors,roof);
    expect(new Set(spots.map(p=>p.art.name)).size,`${r.theme} map ${v}, seed ${seed}`).toBe(10);
    expect(r.grid).toEqual(before);
    for(const p of spots){
      const floor=p.side==='floor';
      expect(r.grid[p.ty][p.tx]).toBe('#');
      expect(p.y).toBe((p.ty+(floor?0:1))*TILE);
      if(r.exterior)expect(p.tx<r.exterior[0]-1||p.tx>r.exterior[1]+1).toBe(true);
      expect(doors.every(d=>Math.abs(p.x-d.x)>=(floor?48:53)||Math.abs(p.y-d.y)>=(floor?44:108))).toBe(true);
      for(const dx of [-1,0,1])for(const dy of [1,2]){
        const ty=p.ty+(floor?-dy:dy);
        expect(r.grid[ty][p.tx+dx]).toBe('.');
        expect(r.secrets.some(s=>inSecret(s,p.tx+dx,ty))).toBe(false);
      }
    }
  }
},20000);

it('caps viewport objects and skips redraws while the camera remains inside a bucket',()=>{
  const r=generateRegion(rules,1,344,undefined,compactLayout(2)),doors=doorSettings(r);
  const roof=ceilingDetails(r,doors),spots=placeBiomeDecor(r,doors,roof);
  expect(placeBiomeDecor(r,doors,roof)).toEqual(spots);
  const p=spots.find(a=>a.side==='floor')!;
  const left=Math.max(0,Math.floor((p.x-100)/32)*32),top=Math.max(0,Math.floor((p.y-140)/32)*32);
  const visible=visibleBiomeDecor(spots,left,top);
  expect(visible).toContain(p);
  expect(visible.filter(s=>s.side==='floor').length).toBeLessThanOrEqual(FLOOR_CAP);
  expect(visible.filter(s=>s.side==='roof').length).toBeLessThanOrEqual(ROOF_CAP);
  expect(visibleBiomeDecor(spots,99999,0)).toHaveLength(0);
  let clears=0,painted=0;
  const g={setDepth:(d:number)=>{expect(d).toBe(DECOR_DEPTH);return g},
    clear:()=>{clears++;return g},fillStyle:()=>g,fillRect:()=>{painted++;return g}};
  const painter=new BiomeFloorDetail({add:{graphics:()=>g}} as unknown as Phaser.Scene,r,doors,roof);
  painter.draw(left,top);expect(painted).toBeGreaterThan(0);
  painter.draw(left+2,top+2);expect(clears).toBe(1);
  painter.draw(left+64,top);expect(clears).toBe(2);
});
