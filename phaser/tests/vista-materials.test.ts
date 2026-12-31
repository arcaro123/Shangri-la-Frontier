import {describe,expect,it} from 'vitest';
import {masonryEtching,paintOrganicVista,surfacePatina,timberJoinery,type VistaInk} from '../src/rendering/vista-materials';

function trace(){
  const output:{c:number;xy:number[];alpha:number}[]=[];
  const a:VistaInk={
    box:(c,x,y,w,h,alpha=1)=>output.push({c,xy:[x,y,x+w,y+h],alpha}),
    shape:(c,xy,alpha=1)=>output.push({c,xy,alpha})
  };
  return {a,output};
}
const fitted=(xy:number[],x:number,y:number,right:number,bottom:number)=>xy.every((n,i)=>
  Number.isFinite(n)&&(i%2?n>=y&&n<=bottom:n>=x&&n<=right));
const kinds=[0,2,3,4];

describe('hand-built vista materials',()=>{
  it('draws four distinct bounded natural silhouettes without touching game space',()=>{
    for(const seed of Array.from({length:25},(_,i)=>i*30721)){
      const signatures=new Set<string>();
      for(const k of kinds){
        const {a,output}=trace();
        paintOrganicVista(a,k,seed);
        expect(output.length).toBeGreaterThan(30);
        expect(output.length).toBeLessThan(155);
        expect(output.every(o=>fitted(o.xy,0,0,400,200))).toBe(true);
        signatures.add(JSON.stringify(output));
      }
      expect(signatures.size).toBe(4);
    }
  });

  it('keeps eight near-wall treatments within their material tile',()=>{
    const themes=['coves','mines','panta','gel','cristall','tron','fortalesa','cripta'];
    for(const seed of Array.from({length:32},(_,i)=>i*23029)){
      const signatures=new Set<string>();
      for(const name of themes){
        const {a,output}=trace();
        surfacePatina(a,name,32,64,seed);
        expect(output.every(o=>fitted(o.xy,32,64,64,96))).toBe(true);
        signatures.add(JSON.stringify(output));
      }
      expect(signatures.size).toBe(8);
    }
  });

  it('fixes joinery and stone ornament to the accepted rear elevations',()=>{
    const {a,output}=trace();
    timberJoinery(a,30,110,24,200,4010);
    masonryEtching(a,5,113,31,83,4030);
    masonryEtching(a,7,260,68,103,4070);
    expect(output.some(o=>o.xy.some((x,i)=>i%2&&x===200))).toBe(true);
    expect(output.every(o=>fitted(o.xy,0,0,400,200))).toBe(true);
  });
});
