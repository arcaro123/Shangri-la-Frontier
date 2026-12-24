import {expect,it} from 'vitest';
import {detailedReliefs,engraveRelief} from '../src/rendering/scene-engraving';
import {storyScenery} from '../src/rendering/story-scenery-art';

it('redraws foreground-readable faces inside the existing scenery footprint',()=>{
  const forms=new Set<string>();
  for(const kind of detailedReliefs){
    const ops:{type:string;xs:number[];ys:number[];shade:number}[]=[];
    const p={
      rec:(c:number,_a:number,x:number,y:number,w:number,h:number)=>{ops.push({type:'r',xs:[x,x+w],ys:[y,y+h],shade:c});},
      pol:(c:number,_a:number,pts:number[][])=>{ops.push({type:'p',xs:pts.map(p=>p[0]),ys:pts.map(p=>p[1]),shade:c});},
      stroke:(c:number,_a:number,pts:number[][])=>{ops.push({type:'s',xs:pts.map(p=>p[0]),ys:pts.map(p=>p[1]),shade:c});},
    };
    expect(engraveRelief(kind,p,{theme:'fortalesa',wear:1,sway:2})).toBe(true);
    expect(ops.length,kind).toBeGreaterThanOrEqual(8);
    expect(ops.every(o=>o.xs.every(x=>Number.isFinite(x)&&Math.abs(x)<=33)&&o.ys.every(y=>Number.isFinite(y)&&y>=-65&&y<=42))).toBe(true);
    forms.add(JSON.stringify(ops));
  }
  expect(forms.size).toBe(12);
});
it('applies redesigned reliefs across every biome while retaining all scene recipes',()=>{
  const types=new Set<string>(detailedReliefs);
  for(const scenes of Object.values(storyScenery)){
    expect(scenes).toHaveLength(5);
    expect(scenes.filter(s=>s.props.some(p=>types.has(p[0]))).length).toBeGreaterThanOrEqual(3);
  }
});
