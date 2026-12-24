import {readFileSync} from 'node:fs';
import type Phaser from 'phaser';
import {expect,it} from 'vitest';
import {ceilingDetails,CeilingScenery,CEILING_VIEW_CAP} from '../src/rendering/ceiling-detail';
import {doorSettings} from '../src/rendering/living-scenery';
import {generateRegion} from '../src/world/generation';
import {inSecret} from '../src/world/secret-room';
import {compactLayout,TILE} from '../src/world/region';
import {prefs} from '../src/ui/preferences';

const rules=JSON.parse(readFileSync('public/fixture/world/rules.json','utf8'));

it('dresses all sixteen maps without adding or changing any tile',()=>{
  const counts:number[]=[];
  for(let id=0;id<8;id++)for(const variant of [1,2] as const){
    const r=generateRegion(rules,id,344,undefined,compactLayout(variant)),before=r.grid.slice();
    const doors=doorSettings(r),spots=ceilingDetails(r,doors);
    counts.push(spots.length);
    for(const s of spots){
      expect(r.grid[s.ty-1][s.tx]).toBe('#');
      expect(s.y).toBe(s.ty*TILE);
      for(const dx of [-1,0,1])for(const dy of [0,1,2]){
        expect(r.grid[s.ty+dy][s.tx+dx]).toBe('.');
        expect(r.secrets.some(v=>inSecret(v,s.tx+dx,s.ty+dy))).toBe(false);
      }
      if(r.exterior)expect(s.tx<r.exterior[0]-2||s.tx>r.exterior[1]).toBe(true);
      expect(doors.every(d=>Math.abs(d.x-s.x)>=72||Math.abs(d.y-s.y)>=155)).toBe(true);
    }
    expect(ceilingDetails(r,doors)).toEqual(spots);
    expect(r.grid).toEqual(before);
  }
  expect(counts.every(n=>n>1),JSON.stringify(counts)).toBe(true);
});

it('culls hidden décor and keeps still art in reduced motion mode',()=>{
  let commands:unknown[]=[],depth=0;
  const g=new Proxy({},{
    get(_target,key){return (...args:unknown[])=>{
      if(key==='setDepth')depth=Number(args[0]);
      else if(key==='clear')commands=[];
      else commands.push([key,args]);
      return g;
    }}
  });
  const scene={add:{graphics:()=>g}} as unknown as Phaser.Scene;
  const r={grid:['#'.repeat(90),...Array(8).fill('.'.repeat(90))],w:90,h:9,theme:'mines',secrets:[],features:[],events:[]};
  const painter=new CeilingScenery(scene,r,[]);
  const prior=prefs.reduceMotion;
  try{
    prefs.reduceMotion=true;painter.draw(0,0,1);const still=JSON.stringify(commands);
    expect(commands.length).toBeGreaterThan(0);
    painter.draw(0,0,2);expect(JSON.stringify(commands)).toBe(still);
    prefs.reduceMotion=false;painter.draw(0,0,2);expect(JSON.stringify(commands)).not.toBe(still);
    expect(commands.filter(c=>Array.isArray(c)&&c[0]==='fillStyle'&&c[1][1]===.91).length).toBeLessThanOrEqual(CEILING_VIEW_CAP);
    expect(depth).toBeLessThan(-7);
    painter.draw(5000,0,1);expect(commands).toHaveLength(0);
  }finally{prefs.reduceMotion=prior}
});
