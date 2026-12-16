import {readFileSync} from 'node:fs';
import {describe,it,expect} from 'vitest';
import {Arena} from '../src/world/arena';
import type {Fixture,Action} from '../src/core/types';
const f=JSON.parse(readFileSync('phaser-audit/fixture.json','utf8')) as Fixture;
describe('Combat feedback lifecycle',()=>{
  it('creates a label only after an effective hit and moves it at the native speed',()=>{
    const a=new Arena(f),e=a.enemies.find(x=>x.spec.sheet==='archer')!;
    const start=e.y;
    a.hit(e,1,1,0);
    expect(a.labels[0]).toMatchObject({text:'1',color:'#ffffff',life:.8,y:start-4});
    const input={held:new Set<Action>(),pressed:new Set<Action>()};
    a.step(1/60,input);
    expect(a.labels[0].y).toBeCloseTo(start-4-40/60);
    for(let i=0;i<48;i++)a.step(1/60,input);
    expect(a.labels.some(x=>x.text==='1')).toBe(false);
  });
  it('bounds cosmetic memory during rapid label creation',()=>{
    const a=new Arena(f);
    for(let i=0;i<40;i++)a.label(0,0,String(i),'#ffffff');
    expect(a.labels.length).toBe(32);
    expect(a.labels[0].text).toBe('8');
  });
});
