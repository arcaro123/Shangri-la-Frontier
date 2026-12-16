import {readFileSync} from 'node:fs';
import {describe,it,expect} from 'vitest';
import {airParticles} from '../src/rendering/ambient';
import type {Fixture} from '../src/core/types';
const f=JSON.parse(readFileSync('phaser-audit/fixture.json','utf8')) as Fixture;
type Command={kind:'rect';color:number[];rect:number[]}|{kind:'line';color:number[];start:number[];end:number[]};
const samples=JSON.parse(readFileSync('phaser-audit/ambient-traces.json','utf8')) as {time:number;commands:Command[]}[];
describe('Native environmental particle rendering',()=>{
  it('matches actual native coordinates, shapes and RGB values at sampled times',()=>{
    expect(samples).toHaveLength(12);
    expect(samples.some(s=>s.commands.length>0)).toBe(true);
    for(const s of samples){
      const commands:Command[]=[];
      for(const p of airParticles(f,s.time)){
        const {x,y,size}=p,color=[p.color>>>16&255,p.color>>>8&255,p.color&255];
        const line=(start:number[],end:number[])=>commands.push({kind:'line',color,start,end});
        if(p.shape==='dot')commands.push({kind:'rect',color,rect:[x,y,size,size]});
        else if(p.shape==='snow')line([x,y],[x+1,y+2]);
        else if(p.shape==='ember')line([x,y],[x,y-2]);
        else{line([x-2,y],[x+2,y]);line([x,y-2],[x,y+2])}
      }
      expect(commands,`ambient time ${s.time}`).toEqual(s.commands);
    }
  });
  it('never draws particles in solid cells',()=>{
    for(const s of samples)for(const p of airParticles(f,s.time))
      expect(f.grid[Math.floor(p.y/f.tile)]?.[Math.floor(p.x/f.tile)]).toBe('.');
  });
});
