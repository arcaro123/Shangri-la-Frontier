import {readFileSync} from 'node:fs';
import {expect,it} from 'vitest';
import type {Action,Fixture} from '../src/core/types';
import {fromQuery} from '../src/classes/loadout';
import {Expedition,worldFixture} from '../src/world/expedition';
import {finalAscentRegion} from '../src/world/final-ascent-region';
import {TILE,type Region} from '../src/world/region';

const base=JSON.parse(readFileSync('public/fixture/fixture.json','utf8')) as Fixture;
for(const stage of [0,1,2] as const)it('climbs ascent '+stage+' with a tank and no positional shortcuts',()=>{
  const r=finalAscentRegion({id:5,seed:31750} as Region,stage);
  expect(r.grid.every(row=>row.length===r.w)).toBe(true);
  expect(r.objects.filter(x=>x.kind==='portal')).toHaveLength(1);
  expect(r.objects.some(x=>x.kind==='boss')).toBe(false);
  expect(r.exitKey).toBeUndefined();
  expect(r.portal[1]).toBeLessThan(r.start[1]-TILE*7);
  const q=new URLSearchParams('classe=tanc');
  const f=worldFixture({...fromQuery(base,q),movementProfile:'agile'},r,q);
  const run=new Expedition({...f,actors:[]},r);
  const {arena:a}=run,p=a.p;
  const natural=stage===1?-1:1,forward:Action=natural<0?'left':'right';
  const step=(move:boolean,heldJump:boolean,pressedJump:boolean)=>{
    const held=new Set<Action>(move?[forward]:[]);if(heldJump)held.add('jump');
    a.step(1/60,{held,pressed:new Set<Action>(pressedJump?['jump']:[])});
  };
  const tops=(x:number,y:number)=>r.grid[y][x]==='#'&&r.grid[y-1][x]!=='#';
  let previous=r.points.start;
  for(const node of r.main.slice(1,-1)){
    const [tx,ty]=r.points[node],target=(tx+.5)*TILE;
    expect(tops(tx,ty),node+' map marker stands on a safe tile').toBe(true);
    let edge=previous[0];while(tops(edge+natural,previous[1]))edge+=natural;
    const lip=(edge+(natural>0?1:0))*TILE;
    for(let i=0;i<220&&(lip-p.cx)*natural>12;i++)step(true,false,false);
    expect(Math.abs(p.y+p.h-previous[1]*TILE)).toBeLessThan(3);
    for(let i=0;i<125;i++){
      if(i>2&&p.ground&&p.y+p.h<ty*TILE-2){
        a.step(1/60,{held:new Set<Action>(['down']),pressed:new Set()});
        continue;
      }
      const jump=i===0;
      step((target-p.cx)*natural>4,true,jump);
      if(i>2&&p.ground&&Math.abs(p.y+p.h-ty*TILE)<2)break;
    }
    expect(Math.round(p.y+p.h),node+' landed floor at '+Math.round(p.cx)).toBe(ty*TILE);
    for(let i=0;i<240&&(target-p.cx)*natural>8;i++)step(true,false,false);
    expect(Math.abs(target-p.cx)).toBeLessThan(35);
    previous=r.points[node];
  }
  for(let i=0;i<220&&(r.portal[0]-p.cx)*natural>8;i++)step(true,false,false);
  expect(Math.abs(r.portal[0]-p.cx)).toBeLessThan(45);
  expect(run.use()).toBe(true);
  expect(run.departure).toBe(true);
});
