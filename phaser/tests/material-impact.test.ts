import {describe,expect,it} from 'vitest';
import {drawMaterialImpacts} from '../src/rendering/material-impact';
import {impactMaterial,rememberImpact,IMPACT_LIFE,MAX_IMPACTS,type MaterialImpact} from '../src/combat/material-contact';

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
