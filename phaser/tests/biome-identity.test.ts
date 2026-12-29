import {readFileSync} from 'node:fs';
import {expect,it} from 'vitest';
import {biomeLayout,compactLayout,mapVariant} from '../src/world/region';
import {generateRegion} from '../src/world/generation';
import {hazardPlan} from '../src/world/biome-hazards';
import {biomeVistas} from '../src/rendering/biome-vistas';
const rules=JSON.parse(readFileSync('public/fixture/world/rules.json','utf8'));
it('has themed terrain rather than just a new background, preserves nodes and still keeps the 2 maps independent',()=>{
  for(const id of [0,1,2,3,4,5,6,7])for(const v of [1,2] as const)for(const seed of [31749,31750,415]){
    const old=generateRegion(rules,id,seed,undefined,compactLayout(v));
    const r=generateRegion(rules,id,seed,undefined,biomeLayout(v));
    expect(r.points).toEqual(old.points);
    expect(r.main).toEqual(old.main);
    expect(r.edges).toEqual(old.edges);
    expect(r.grid).not.toEqual(old.grid);
    expect(mapVariant(r.routeLayout)).toBe(v);
    const art=biomeVistas(r);
    expect(art.length).toBeGreaterThan(2);
    expect(new Set(art.map(v=>v.kind))).toEqual(new Set([id]));
    expect(art.some(v=>Math.abs(v.x-r.start[0])<32&&v.y===r.start[1]),`vista d’entrada ${id} mapa ${v} llavor ${seed}`).toBe(true);
    for(const o of r.objects.filter(x=>x.kind==='boss'||x.kind==='ambush'))
      expect(r.grid[o.y/32].slice(o.left!/32,o.right!/32)).toMatch(/^#+$/);
    expect(!!r.exitKey).toBe(id===0);
    for(const [id,k] of [[1,'cart'],[2,'acid'],[4,'crystal'],[5,'dark'],[6,'boulder']] as const)
      if(r.id===id)expect(hazardPlan(r).some(o=>o.kind===k),`perill ${k} mapa ${v} llavor ${seed}`).toBe(true);
  }
},16000);

it('anchors the new fortress piers to the room ceiling, not a free-standing silhouette',()=>{
  for(const v of [1,2] as const){
    const r=generateRegion(rules,6,31749,undefined,biomeLayout(v));
    const vistas=biomeVistas(r);
    expect(vistas.length).toBeGreaterThan(2);
    for(const a of vistas){
      expect(a.ceiling).toHaveLength(4);
      for(const [i,y] of a.ceiling!.entries()){
        const col=Math.floor((a.x+a.w*([12,132,268,388][i]/400-.5))/32);
        const row=y/32;
        // An open side shaft uses the top of the room as a rendering cutoff.
        expect(r.grid[row-1]?.[col]==='#'||y<=(a.y-a.h)).toBe(true);
        expect(y).toBeLessThan(a.y-64);
      }
    }
  }
});
