import {describe,expect,it} from 'vitest';
import {spiderMesh,spiderPounce} from '../src/animations/spider-pounce';
import {paintBossPixels} from '../src/rendering/boss-pixels';
import {rotatedBossFoot} from '../src/animations/boss-render-motion';
import {bossContactY} from '../src/animations/boss-rig';

const initial={time:1,tele:0,tell:.46,vy:0,ground:true,contactAt:-Infinity,dead:false,active:true};
const sample=(delta:Partial<typeof initial>)=>spiderPounce({...initial,...delta});
describe('Reina aranya · preparació, recepció i recuperació',()=>{
  it('respects disabled visual motion, resets and pauses without manufacturing contact',()=>{
    for(const delta of [{active:false},{dead:true},{contactAt:2},{contactAt:.1},{contactAt:.8,ground:false}])expect(sample(delta)).toBeUndefined();
    expect(spiderPounce({...initial,tele:.2},true)).toBeUndefined();
    expect(sample({tele:.3})?.darkness).toBeLessThan(sample({tele:.1})!.darkness);
    expect(sample({ground:false,vy:-490})?.reach).toBe(0);
    expect(sample({ground:false,vy:490})?.reach).toBe(1);
  });

  it('places the front feet before the abdominal weight peaks, then returns to rest',()=>{
    const first=sample({contactAt:1})!;
    const impact=sample({contactAt:.935})!;
    expect(first.reach).toBe(1);expect(first.brace).toBe(0);
    expect(impact.brace).toBeCloseTo(1);
    expect(sample({contactAt:.7})!.brace).toBeLessThan(.4);
    expect(sample({contactAt:.52})).toBeUndefined();
    const mesh=spiderMesh(impact),shoulder=4*9+5,forefoot=6*9+7;
    expect(mesh.posed[shoulder][1]).toBeGreaterThan(mesh.grid.points[shoulder][1]+5);
    expect(mesh.posed[forefoot][0]).toBeGreaterThan(mesh.grid.points[forefoot][0]+2);
  });

  it('preserves a non-inverted pixel mesh and clamps the visible toe to ground at either facing',()=>{
    const pad=16,side=160;
    const source=new Uint8ClampedArray(128*128*4);
    for(let i=0;i<source.length;i+=4){source[i]=220;source[i+3]=255}
    for(const p of [sample({tele:.01}),sample({ground:false,vy:-520}),sample({ground:false,vy:540}),
      sample({contactAt:1}),sample({contactAt:.935}),sample({contactAt:.6})]){
      const mesh=spiderMesh(p!);
      for(const [a,b,c] of mesh.grid.faces){
        const [p,q,r]=[a,b,c].map(i=>mesh.posed[i]),ux=q[0]-p[0],uy=q[1]-p[1],vx=r[0]-p[0],vy=r[1]-p[1];
        expect(ux*vy-uy*vx).toBeGreaterThan(70);
      }
      const cols=new Int16Array(side);
      const edge=paintBossPixels(source,128,128,new Uint8ClampedArray(side*side*4),side,pad,mesh,cols);
      expect(edge).toBeGreaterThan(127);
      expect(edge).toBeLessThan(side-1);
      const feet=Array.from(cols.entries()).filter(([,y])=>y>=0)
        .map(([x,y])=>[x+.5-(pad+64),y+1-(pad+108.5)] as [number,number]);
      for(const f of [-1,1]){
        const bottom=rotatedBossFoot(feet,edge+1-(pad+108.5),f,7,.5),draw=bossContactY(300,300,bottom,true);
        expect(draw+bottom).toBeCloseTo(300);
      }
    }
  });
});
