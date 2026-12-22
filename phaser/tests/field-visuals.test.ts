import {describe,expect,it} from 'vitest';
import type Phaser from 'phaser';
import {drawAttackSignal} from '../src/rendering/attack-signals';
import {glowCoverage} from '../src/rendering/field-lighting';
import {hazardEffect} from '../src/rendering/guardian-effects';
import {sealedZone} from '../src/rendering/zone-cues';

function graphics(){
  const commands:unknown[][]=[];
  const g=new Proxy({},{
    get(_target,key){return (...args:unknown[])=>{commands.push([key,...args]);return g}}
  }) as Phaser.GameObjects.Graphics;
  return {g,commands};
}

describe('readable field effects',()=>{
  it('uses a bounded radial light mask with no rectangular edge',()=>{
    expect(glowCoverage(0)).toBe(1);
    expect(glowCoverage(.5)).toBe(.5);
    expect(glowCoverage(1)).toBe(0);
    expect(glowCoverage(2)).toBe(0);
  });
  it('places the same centered enemy mark, with no vectors or area shapes',()=>{
    const {g,commands}=graphics();
    drawAttackSignal(g,120,100);
    expect(commands.filter(c=>c[0]==='lineBetween'||c[0]==='fillTriangle')).toHaveLength(0);
    expect(commands).toContainEqual(['fillRoundedRect',111,64,18,20,3]);
  });
  it('reveals active hazards but not their prepared hit area',()=>{
    const {g,commands}=graphics();
    const h={box:()=>({x:10,y:20,w:42,h:30}),dmg:5,life:1,delay:.5,maxDelay:.8};
    hazardEffect(g,h);
    expect(commands).toHaveLength(0);
    hazardEffect(g,{...h,delay:0});
    expect(commands).toContainEqual(['fillRect',10,20,42,30]);
  });
  it('draws text-free silhouettes, and seals only active and visible gates',()=>{
    const {g,commands}=graphics(),o={kind:'ambush' as const,x:100,y:300,left:20,right:180};
    sealedZone(g,o,false,2000,0,0);
    expect(commands).toHaveLength(0);
    sealedZone(g,o,false,0,0,0);
    const length=commands.length;
    expect(length).toBeGreaterThan(0);
    sealedZone(g,o,true,0,0,0);
    expect(commands.length).toBeGreaterThan(2*length);
  });
});
