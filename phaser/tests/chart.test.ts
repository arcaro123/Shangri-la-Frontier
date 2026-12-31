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
    expect(marks()).toEqual(['player','entry','bench']);
    found.add(0);c.reveal(...r.start,found);
    expect(marks()).toEqual(['player','entry','chest','bench']);
    c.reveal(r.portal[0]-30,r.portal[1]-24,found);
    expect(marks()).toEqual(['player','entry','locked','chest','bench']);
    cleared.add(0);cleared.add(1);
    expect(marks()).toEqual(['player','entry','exit','opened','bench']);
  });
  it('hides an exit until the player approaches, not after remotely surveying the region',()=>{
    const r={...region,exitKey:{x:4*32,y:4*32,node:'start'},portal:[59*32,39*32] as [number,number]};
    const c=new Chart(r),cleared=new Set<number>();
    const gate=(key=false)=>c.markers(...r.start,cleared,key).find(m=>m.kind==='locked'||m.kind==='exit');
    c.reveal(...r.start,new Set(),2);
    expect(gate()).toBeUndefined();
    c.revealArea(r.portal[0],r.portal[1]-24,new Set(),6);
    expect(c.seen(59,38)).toBe(true);
    expect(gate(true)).toBeUndefined();
    c.reveal(r.portal[0]-24,r.portal[1]-30,new Set());
    expect(gate()).toEqual({kind:'locked',x:59,y:38.25});
    expect(gate(true)?.kind).toBe('locked');
    cleared.add(0);
    expect(gate()?.kind).toBe('locked');
    expect(gate(true)?.kind).toBe('exit');
    const next=new Chart(r);
    next.restore(c.save(),c.exitDiscovered);
    expect(next.markers(...r.start,cleared,true)).toContainEqual({kind:'exit',x:59,y:38.25});
    const old=new Chart(r);
    old.restore(c.save());
    expect(old.exitDiscovered).toBe(false);
  });
  it('does not discover an exit through a wall even when geographically close',()=>{
    const r={...region,portal:[40*32+16,22*32] as [number,number],
      grid:Array.from({length:40},()=>'.'.repeat(38)+'#'+'.'.repeat(25))};
    const c=new Chart(r);
    c.reveal(37*32+16,22*32-24,new Set());
    expect(c.exitDiscovered).toBe(false);
    c.reveal(39*32+16,22*32-24,new Set());
    expect(c.exitDiscovered).toBe(true);
  });
});

describe('Cartografia precisa',()=>{
  it('no dibuixa una sala separada pel mur quan només es passa al seu costat',()=>{
    const r={...region,w:21,h:12,grid:Array(12).fill('#'+'.'.repeat(7)+'##'+'.'.repeat(10)+'#'),secrets:[]};
    const c=new Chart(r),found=new Set<number>();
    c.reveal(6*32+16,6*32+16,found,6);
    expect(c.seen(8,6)).toBe(true);
    expect(c.seen(10,6)).toBe(false);
    c.reveal(12*32+16,6*32+16,found,6);
    expect(c.seen(10,6)).toBe(true);
  });
  it('actualitza el minimapa encara que no canviï el percentatge sencer',()=>{
    const c=new Chart(region),found=new Set<number>();
    c.revealArea(8*32+16,8*32+16,found,0);
    const v=c.version;
    expect(c.percent).toBe(0);
    c.revealArea(9*32+16,8*32+16,found,0);
    expect(c.version).toBe(v+1);
    expect(c.percent).toBe(0);
    c.revealArea(9*32+16,8*32+16,found,0);
    expect(c.version).toBe(v+1);
  });
  it('torna a aplicar el radi quan augmenta sense canviar de casella',()=>{
    const c=new Chart(region),found=new Set<number>();
    c.reveal(...region.start,found,2);
    expect(c.seen(39,20)).toBe(false);
    c.reveal(...region.start,found,4);
    expect(c.seen(39,20)).toBe(true);
  });
});
