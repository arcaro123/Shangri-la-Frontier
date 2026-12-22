import {readFileSync} from 'node:fs';
import {describe,expect,it} from 'vitest';
import {generateRegion,maxSeed} from '../src/world/generation';
import type {Rules} from '../src/world/generation/room';
import {parseSeed,regionChoice,seeds,travelURL} from '../src/world/region';
import {featureFrame} from '../src/rendering/feature-view';

const rules:Rules=JSON.parse(readFileSync('public/fixture/world/rules.json','utf8'));

describe('Browser world generation against native build_level',()=>{
  for(const seed of [...seeds,0,42,1000000,maxSeed,4,10,17,40])for(let n=0;n<8;n++){
    it('reproduces seed '+seed+' biome '+n+' including optional geometry and spawn order',()=>{
      const reference=JSON.parse(readFileSync('phaser-audit/world/'+seed+'-'+n+'.json','utf8'));
      const r=generateRegion(rules,n,seed);
      expect(r).toStrictEqual(reference);
      const {frames}=JSON.parse(readFileSync('public/fixture/world/land-'+r.theme+'.json','utf8'));
      for(const o of r.features!){
        const state={...o,done:false,restored:false,hits:0,elapsed:0,vx:0};
        expect(frames[featureFrame(state)]).toBeDefined();
        if(o.ruin)expect(frames[featureFrame({...state,restored:true})]).toBeDefined();
      }
    });
  }
  it('repeats a new seed independently of visits and prior generations',()=>{
    const r=generateRegion(rules,3,565169);
    const again=generateRegion(rules,3,565169);
    expect(r).toEqual(again);
    expect(r.grid).not.toEqual(generateRegion(rules,3,565170).grid);
    r.enemies[0].x=0;r.objects.length=0;
    expect(again).toEqual(generateRegion(rules,3,565169));
  });
  it('keeps zero, arbitrary seeds and the unsigned limit through a portal',()=>{
    for(const seed of [0,1,23482,2**31,maxSeed]){
      const url=new URL(travelURL('https://vortex.test/?mon=0',2,seed,[0]));
      expect(regionChoice(url.searchParams)).toEqual({id:2,seed,variant:1});
    }
    for(const text of ['','1.2','3e2','-1','4294967296','NaN','0xf',null])expect(parseSeed(text)).toBeUndefined();
    for(const seed of [-1,1.5,maxSeed+1,Infinity,NaN])expect(()=>generateRegion(rules,0,seed)).toThrow();
  });
});
