import {describe,expect,it} from 'vitest';
import {Transit,cabinSignal} from '../src/world/transit';
import type {Lift,Region} from '../src/world/region';
import {Tiles,type Body} from '../src/physics/tiles';

const shaft:Lift={x:144,high:96,low:416,stops:[96,416]};
function room(lifts:Lift[]=[shaft]):Region{
  return {id:0,seed:1,name:'Test',theme:'coves',w:10,h:20,grid:[],start:[144,96],portal:[80,416],next:[1],
    lifts,secrets:[{mouth:[1,6],bounds:[1,3,2,4]}],main:[],points:{},edges:[],objects:[],enemies:[],torches:[],decor:[]};
}
function rider(x=144,feet=96):Body & {readonly cx:number;readonly cy:number}{
  return {x:x-12,prevX:x-12,y:feet-44,prevY:feet-44,w:24,h:44,vx:50,vy:1,ground:false,
    get cx(){return this.x+12},get cy(){return this.y+22}};
}

describe('Cabins and secret chambers',()=>{
  it('uses the native horizontal limit and strict vertical tolerance',()=>{
    const t=new Transit(room());
    expect(t.near(rider(192,107.99))).toBe(t.lifts[0]);
    expect(t.near(rider(192.1))).toBeUndefined();
    expect(t.near(rider(144,108))).toBeUndefined();
    expect(t.use(rider(),-1)).toBe(false);
    expect(t.use(rider(144,416),1)).toBe(false);
  });

  it('merges consecutive shafts, keeps the middle stop and defaults to up there',()=>{
    const lower={...shaft,high:416,low:608,stops:[416,608]};
    const r=room([lower,shaft]),t=new Transit(r),p=rider(140,90);
    expect(t.lifts).toHaveLength(1);
    expect(t.lifts[0].stops).toEqual([96,416,608]);
    expect(t.use(p)).toBe(true);
    expect(t.riding).toBe(true);
    expect(t.near(p)).toBeUndefined();
    t.step(p,.125);
    expect([p.prevX,p.prevY,p.x,p.y]).toEqual([132,52,132,92]);
    expect([p.vx,p.vy]).toEqual([0,0]);
    t.step(p,1);
    expect(t.riding).toBe(false);
    expect(p.safePosition).toEqual([132,372]);
    expect(t.use(p)).toBe(true);
    expect(t.lifts[0].target).toBe(96);
    expect(r.lifts[1].stops).toEqual([96,416]);
  });

  it('calls a remote cabin without moving the player and requires a second press to board',()=>{
    const t=new Transit(room()),p=rider(120,416);
    expect(t.use(p,-1)).toBe(true);
    expect(t.riding).toBe(false);
    expect(t.use(p,-1)).toBe(false);
    t.step(p,1);
    expect([p.cx,p.y+p.h,p.vx,p.vy]).toEqual([120,416,50,1]);
    expect(t.use(p,-1)).toBe(true);
    t.step(p,1);
    expect([p.cx,p.y+p.h,p.ground]).toEqual([144,96,true]);
    expect(t.riding).toBe(false);
  });

  it('climbs ladders at 250 px/s and snaps the final fractional step to the landing',()=>{
    const t=new Transit(room([{...shaft,ladder:true}])),p=rider();
    t.use(p,1);
    for(let i=0;i<76;i++)t.step(p,1/60);
    expect(p.y+p.h).toBeCloseTo(96+250*76/60);
    expect(t.riding).toBe(true);
    t.step(p,1/60);
    expect(p.y+p.h).toBe(416);
    expect(t.riding).toBe(false);
    expect(t.near(p,-1)).toBe(t.lifts[0]);
  });

  it('prefers the closest usable shaft and redirects riders when arena doors close',()=>{
    const t=new Transit(room([shaft,{...shaft,x:208}])),p=rider(180);
    t.use(p,1);
    expect(t.lifts[1].riding).toBe(true);
    t.step(p,.5);
    t.lock({left:206,right:230,floor:99});
    t.step(p,.5);
    expect(p.safePosition).toEqual([196,52]);
    expect(t.near(p)).toBeUndefined();
    t.lock();
    expect(t.near(p)).toBe(t.lifts[1]);
  });

  it('can end the ride immediately at the sealed stop',()=>{
    const t=new Transit(room()),p=rider();
    t.use(p);
    t.lock({left:130,right:150,floor:96});
    t.step(p,1/60);
    expect(t.riding).toBe(false);
    expect(p.safePosition).toEqual([132,52]);
  });

  it('tests player centre against half-open tile bounds and remembers previous visits',()=>{
    const r=room(),t=new Transit(r);
    t.step(rider(96,118),0);
    t.step(rider(32,246),0);
    expect(t.found.size).toBe(0);
    t.step(rider(32,118),0);
    t.step(rider(),0);
    expect([...t.found]).toEqual([0]);
    expect(new Transit(r).found.size).toBe(0);
  });
});

describe('Walkable cabin and marked stops',()=>{
  const dt=1/60;
  const openTiles=()=>new Tiles(Array.from({length:22},()=>'.'.repeat(12)),32);
  const simulate=(t:Transit,p:ReturnType<typeof rider>,tiles:Tiles,frames:number,dx:number)=>{
    for(let i=0;i<frames;i++){
      t.prepare(p,tiles);
      p.vx=dx;p.vy+=1600*dt;
      tiles.move(p,dt);
      t.step(p,dt,tiles);
    }
  };

  it('lets the rider walk on a descending cabin, preserves the offset at arrival and can go back up',()=>{
    const t=new Transit(room(),true),tiles=openTiles(),p=rider(140);
    expect(t.use(p,1)).toBe(true);
    expect(t.fixedRide).toBe(false);
    expect(p.cx).toBe(140);
    simulate(t,p,tiles,18,120);
    expect(t.riding).toBe(true);
    expect(p.ground).toBe(true);
    expect(p.cx).toBeCloseTo(176);
    expect(p.y+p.h).toBeCloseTo(192);
    simulate(t,p,tiles,42,0);
    expect(t.riding).toBe(false);
    expect(p.cx).toBeCloseTo(176);
    expect(p.y+p.h).toBe(416);
    expect(t.use(p,-1)).toBe(true);
    simulate(t,p,tiles,60,0);
    expect(p.y+p.h).toBe(96);
    expect(p.cx).toBeCloseTo(176);
  });

  it('allows a jump and a landing while the cabin keeps moving',()=>{
    const t=new Transit(room(),true),tiles=openTiles(),p=rider();
    t.use(p,1);simulate(t,p,tiles,9,0);
    p.vy=-320;
    simulate(t,p,tiles,2,0);
    expect(t.riding).toBe(false);
    expect(p.ground).toBe(false);
    expect(p.y+p.h).toBeLessThan(t.lifts[0].y);
    simulate(t,p,tiles,47,0);
    expect(t.riding).toBe(true);
    expect(p.ground).toBe(true);
    expect(p.y+p.h).toBeCloseTo(t.lifts[0].y);
  });

  it('never snaps the rider back after stepping off the edge',()=>{
    const t=new Transit(room(),true),tiles=openTiles(),p=rider(182);
    t.use(p,1);
    simulate(t,p,tiles,30,170);
    expect(p.cx).toBeGreaterThan(240);
    expect(t.riding).toBe(false);
    expect(p.ground).toBe(false);
  });

  it('signals the call, waits at the marked stop and never transports the caller early',()=>{
    const t=new Transit(room(),true),p=rider(120,416),c=t.lifts[0];
    expect(cabinSignal(c,416)).toBe('remote');
    expect(t.use(p)).toBe(true);
    expect(cabinSignal(c,416)).toBe('incoming');
    expect(t.waiting(p)).toBe(true);
    t.step(p,1);
    expect(cabinSignal(c,416)).toBe('ready');
    expect(t.waiting(p)).toBe(false);
    expect(p.cx).toBe(120);
    expect(p.y+p.h).toBe(416);
  });
});
