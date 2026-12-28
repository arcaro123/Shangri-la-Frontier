import {describe,expect,it} from 'vitest';
import {Chart} from '../src/ui/chart';
import type {Region} from '../src/world/region';

const region:Region={
  id:1,seed:31749,name:'Les Mines Oblidades',theme:'mines',w:64,h:40,grid:Array(40).fill('.'.repeat(64)),
  start:[32*32,20*32],portal:[39*32,22*32],next:[],main:[],points:{},edges:[],decor:[],torches:[],enemies:[],
  secrets:[{mouth:[36,21],bounds:[36,20,2,2]}],
  objects:[{kind:'boss',x:32*58,y:32*20},{kind:'chest',x:32*36,y:32*21},{kind:'bench',x:0,y:32*4}],
  lifts:[{x:32*20,high:32*10,low:32*28,stops:[32*10,32*20,32*28]}]
};

describe('Fog and exploration chart',()=>{
  it('reveals exactly the base native ellipse without revealing a hidden chamber',()=>{
    const c=new Chart(region);
    c.reveal(32*32,32*20,new Set());
    let visible=0,mismatches=0;
    for(let y=0;y<40;y++)for(let x=0;x<64;x++){
      const expected=(x-32)**2/4+(y-20)**2<=14**2&&!(x>=36&&x<38&&y>=20&&y<22);
      if(expected)visible++;
      if(c.seen(x,y)!==expected)mismatches++;
    }
    expect(mismatches).toBe(0);
    expect(c.percent).toBe(Math.round(100*visible/(40*64)));
    c.reveal(32*32+4,32*20+5,new Set([0]));
    expect(c.seen(36,20)).toBe(true);
    c.reveal(0,0,new Set([0]));
    expect(c.seen(-1,1)).toBe(false);
    expect(c.seen(36,20)).toBe(true);
  });
  it('shows the exit and only discovered chests, the player, entry and campfire',()=>{
    const r={...region,objects:[...region.objects,{kind:'bench' as const,x:32*34,y:32*22},{kind:'trap' as const,x:32*30,y:32*18}]};
    const c=new Chart(r),found=new Set<number>(),cleared=new Set<number>();
    const marks=()=>c.markers(...r.start,cleared).map(m=>m.kind);
    c.reveal(...r.start,found);
    expect(marks()).toEqual(['player','entry','locked','bench']);
    found.add(0);c.reveal(...r.start,found);
    expect(marks()).toEqual(['player','entry','locked','chest','bench']);
    cleared.add(0);cleared.add(1);
    expect(marks()).toEqual(['player','entry','exit','opened','bench']);
  });
  it('marks an unseen exit without revealing the path and respects both the key and the boss',()=>{
    const r={...region,exitKey:{x:4*32,y:4*32,node:'start'},portal:[59*32,39*32] as [number,number]};
    const c=new Chart(r),cleared=new Set<number>();
    c.reveal(...r.start,new Set(),2);
    const gate=()=>c.markers(...r.start,cleared,false).find(m=>m.kind==='locked'||m.kind==='exit');
    expect(gate()).toEqual({kind:'locked',x:59,y:38.25});
    expect(c.seen(59,38)).toBe(false);
    expect(c.markers(...r.start,cleared,true)).toContainEqual({kind:'locked',x:59,y:38.25});
    cleared.add(0);
    expect(gate()?.kind).toBe('locked');
    expect(c.markers(...r.start,cleared,true)).toContainEqual({kind:'exit',x:59,y:38.25});
    expect(c.seen(59,38)).toBe(false);
  });
});
