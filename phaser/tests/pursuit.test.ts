import {describe,it,expect} from 'vitest';
import {Tiles,Body} from '../src/physics/tiles';
import {plan,trial,Pursuit} from '../src/enemies/pursuit';
const f={gravity:1900,maxFall:1100};
const grid=['####################',...Array.from({length:10},()=> '#..................#'),'####################'];
const tiles=new Tiles(grid,32);
const body=():Body=>({x:96,y:302,w:26,h:50,vx:0,vy:0,ground:true,prevX:96,prevY:302});
describe('Bounded native-style pursuit',()=>{
  it('simulates landings on a copy without moving the real actor',()=>{const b=body(),before={...b};const r=trial(b,tiles,f,195,-650);expect(r).not.toBeNull();expect(r![0]).toBeGreaterThan(b.x+b.w/2);expect(b).toEqual(before)});
  it('finds a useful directed jump rather than teleporting',()=>{const b=body();const c=plan(b,tiles,f,300,327);expect(c).not.toBeNull();expect(c![0]).toBeGreaterThan(0);expect(c![1]).toBeLessThan(0);expect(b.x).toBe(96)});
  it('does not perform a new search with exhausted frame budget',()=>{const b=body(),p={...body(),x:280,y:230};const pursuit=new Pursuit();const budget={remaining:0};expect(pursuit.update(b,tiles,f,p,1,1/60,false,budget)).toBe(false);expect(b.ground).toBe(true);expect(pursuit.motion).toBeNull()});
});
