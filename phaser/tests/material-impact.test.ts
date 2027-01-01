import {readFileSync} from 'node:fs';
import {describe,expect,it} from 'vitest';
import {Arena} from '../src/world/arena';
import type {Fixture} from '../src/core/types';
import {drawMaterialImpacts} from '../src/rendering/material-impact';
import {impactGesture,impactMaterial,rememberImpact,IMPACT_LIFE,MAX_IMPACTS,type MaterialImpact} from '../src/combat/material-contact';

const sample:MaterialImpact={x:170,y:190,face:1,born:16,material:'iron',weight:1,seed:103};
function paint(events:readonly MaterialImpact[],tick:number,reduced=false,px=100,py=100){
  const commands: Array<[string,...number[]]>=[];
  const g=new Proxy({}, {get:(_,key:string)=>(...vectors:number[])=>{commands.push([key,...vectors]);return g}});
  drawMaterialImpacts(g as Parameters<typeof drawMaterialImpacts>[0],events,tick,px,py,reduced);
  return commands;
}

describe('Material-aware contact presentations',()=>{
  it('distinguishes metal, bone, soft, and spell-touched materials and respects a block',()=>{
    expect(['knight','skeleton','drac','slime','mage'].map(s=>impactMaterial(s,false))).toEqual(['iron','bone','flesh','slime','arcane']);
    expect(impactMaterial('mage',true)).toBe('iron');
    expect(impactMaterial('slime',false,true)).toBe('iron');
    const art=['iron','bone','flesh','slime','arcane'].map(material=>paint([{...sample,material:material as MaterialImpact['material']}],19));
    expect(new Set(art.map(a=>JSON.stringify(a))).size).toBe(5);
    expect(art.flat(2).filter(n=>typeof n==='number').every(Number.isFinite)).toBe(true);
  });
  it('ages only after contact, stays local, and honors reduced motion',()=>{
    expect(paint([sample],15)).toHaveLength(0);
    expect(paint([sample],16)).not.toHaveLength(0);
    expect(paint([sample],16, true).length).toBeLessThan(paint([sample],16).length);
    expect(paint([sample],22,true)).toHaveLength(0);
    expect(paint([sample],16+IMPACT_LIFE)).toHaveLength(0);
    expect(paint([sample],18,false,1000,1000)).toHaveLength(0);
  });
  it('keeps combat bursts deterministic and bounded; newest contacts remain visible',()=>{
    const q:MaterialImpact[]=[];
    for(let i=0;i<60;i++)rememberImpact(q,{...sample,born:i,seed:i*29});
    expect(q.length).toBe(MAX_IMPACTS);
    expect(q[0].born).toBe(60-MAX_IMPACTS);
    expect(q[q.length-1].born).toBe(59);
    const out=paint(q,60);
    expect(out).toEqual(paint(q,60));
    expect(out.length).toBeLessThan(MAX_IMPACTS*30);
  });
});

it('makes a dagger brief, a mace heavy, and separates piercing from magic',()=>{
  const {weapons}=JSON.parse(readFileSync('public/fixture/fixture.json','utf8'));
  const keys=['daga','maca','arc','tom_llamps'] as const;
  const gestures=keys.map(id=>impactGesture(weapons[id]));
  expect(gestures).toEqual(['cut','crush','pierce','pulse']);
  const hits=gestures.map(gesture=>({...sample,gesture}));
  expect(new Set(hits.map(hit=>JSON.stringify(paint([hit],17)))).size).toBe(4);
  expect(paint([hits[1]],22).length).toBeGreaterThan(paint([hits[0]],22).length);
  expect(paint([hits[0]],28)).toHaveLength(0);
  expect(paint([hits[1]],28).length).toBeGreaterThan(0);
  const a=paint([hits[1]],17,true);
  expect(a).toEqual(paint([hits[0]],17,true));
  expect(a.every(([operation])=>operation==='fillStyle'||operation==='fillRect')).toBe(true);
});

it('threads the weapon gesture from a real arena contact without changing damage',()=>{
  const base=JSON.parse(readFileSync('public/fixture/fixture.json','utf8')) as Fixture;
  const hit=(id:string,polish:boolean)=>{
    const a=new Arena(structuredClone(base));
    a.enemyPolish=polish;
    const e=a.enemies[0];
    e.lastWeapon=id;
    const hp=e.hp;
    expect(a.hit(e,5,1,100,[])).toBe(true);
    return {delta:hp-e.hp,gesture:a.materialImpacts[0]?.gesture,tick:a.materialImpacts[0]?.born};
  };
  expect(hit('daga',true)).toEqual({delta:hit('daga',false).delta,gesture:'cut',tick:0});
  expect(hit('maca',true)).toEqual({delta:hit('maca',false).delta,gesture:'crush',tick:0});
});
