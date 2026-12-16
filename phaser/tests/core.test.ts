import {describe,it,expect} from 'vitest';
import {FixedClock} from '../src/core/clock';
import {Tiles,Body} from '../src/physics/tiles';
import {createAttack,contact,strikeBox} from '../src/combat/attack';
import type {Weapon} from '../src/core/types';
describe('independència de la freqüència',()=>{
  it('60,90,120,144 Hz tenen els mateixos 600 passos en 10 s',()=>{for(const hz of [60,90,120,144]){const c=new FixedClock();let n=0;for(let i=0;i<hz*10;i++)c.advance(1000/hz,()=>n++);expect(n).toBe(600);expect(c.discarded).toBe(0)}});
  it('atura recuperació massiva després de suspensió',()=>{const c=new FixedClock();c.advance(1000,()=>{});expect(c.ticks).toBe(5);expect(c.discarded).toBeGreaterThan(.9)});
});
describe('col·lisió i contacte',()=>{
  it('aterra en plataforma i travessa quan baixa',()=>{const t=new Tiles(['......','......','.====.','......','######'],32);const b:Body={x:64,y:32,w:20,h:20,prevX:64,prevY:32,vx:0,vy:200,ground:false};t.move(b,.1);expect(b.y).toBe(44);expect(b.ground).toBe(true);b.vy=200;t.move(b,.1,true);expect(b.y).toBeGreaterThan(44)});
  it('no repeteix el contacte dins el mateix atac',()=>{const w={reach:[80,40],combo:3} as Weapon;const a=createAttack(w,0,1);const b=strikeBox({x:0,y:0,w:24,h:44},a),e={x:42,y:4,w:20,h:30};expect(contact(a,b,'enemy',e)).toBe(true);for(let i=0;i<120;i++)expect(contact(a,b,'enemy',e)).toBe(false);expect(contact(createAttack(w,1,1),b,'enemy',e)).toBe(true)});
});
