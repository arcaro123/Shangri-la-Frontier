import {describe,expect,it} from 'vitest';
import {Transit} from '../src/world/transit';
import type {Lift,Region} from '../src/world/region';
import type {Body} from '../src/physics/tiles';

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
