import {describe,expect,it} from 'vitest';
import {depthLooks,depthPlanes,placeDepth} from '../src/rendering/biome-depth';

const names=['coves','mines','panta','gel','cristall','tron','fortalesa','cripta'] as const;

describe('bay depth art',()=>{
  it('uses named distinct rear-wall palettes in every biome',()=>{
    expect(Object.keys(depthLooks)).toEqual(names);
    expect(new Set(names.map(n=>JSON.stringify(depthLooks[n]))).size).toBe(8);
    expect(depthPlanes).toHaveLength(3);
    for(const n of names)expect(new Set(depthLooks[n].map(p=>p[0])).size).toBe(3);
  });
  it('stays behind the mine cart wall reflections and terrain',()=>{
    expect([...depthPlanes].sort((a,b)=>a-b)).toEqual([...depthPlanes]);
    expect(depthPlanes.every(p=>p>-10&&p< -9.98)).toBe(true);
  });
  it('keeps animated planes in their own rear-wall bay',()=>{
    for(const room of [{left:6,right:90,top:4,floor:94,seed:497},{left:200,right:904,top:132,floor:478,seed:112}]){
      for(const look of Object.values(depthLooks))for(const [i,p] of look.entries())for(let t=0;t<40;t+=.25){
        const {x,y,width,height,alpha}=placeDepth(room,p,i,t,false);
        expect(x-width/2).toBeGreaterThanOrEqual(room.left-.5);
        expect(x+width/2).toBeLessThanOrEqual(room.right+.5);
        expect(y-height/2).toBeGreaterThanOrEqual(room.top-.5);
        expect(y+height/2).toBeLessThanOrEqual(room.floor+.5);
        expect(alpha).toBeGreaterThan(0);
        expect(alpha).toBeLessThan(.5);
      }
    }
  });
  it('separates moving swamp banks but freezes them in reduced motion',()=>{
    const room={left:0,right:400,top:0,floor:200,seed:51};
    const look=depthLooks.panta;
    const start=look.map((p,i)=>placeDepth(room,p,i,0,false));
    expect(start[0].y).toBeLessThan(start[1].y);
    expect(start[1].y).toBeLessThan(start[2].y);
    for(const [i,p] of look.entries()){
      expect(new Set([0,2,4,8,13].map(t=>JSON.stringify(placeDepth(room,p,i,t,false)))).size).toBeGreaterThan(1);
      expect(placeDepth(room,p,i,13,true)).toEqual(start[i]);
    }
  });
});
