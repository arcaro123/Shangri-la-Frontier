import {readFileSync} from 'node:fs';
import {describe,it,expect} from 'vitest';
import {Arena} from '../src/world/arena';
import {createAttack,strikeBox} from '../src/combat/attack';
import type {Fixture} from '../src/core/types';
const f=JSON.parse(readFileSync('phaser-audit/fixture.json','utf8')) as Fixture;
function prepare(parry=false){const a=new Arena(f),w={...f.weapons.espasa,tags:parry?['parry']:[]};const attack=createAttack(w,0,1);attack.t=w.startup;const b=strikeBox(a.p,attack);const x=b.x+b.w/2,y=b.y+b.h/2;return {a,attack,x,y}}
describe('Native melee projectile interception',()=>{
  it('removes hostile arrows but preserves waves and friendly shots',()=>{const {a,attack,x,y}=prepare();a.shot(x,y,-100,0,2,0,true);a.shot(x,y,-100,0,2,0,true,38,26,1.8,'wave');a.shot(x,y,100,0,2,0,false);a.attack(attack,0);expect(a.shots[0].active).toBe(false);expect(a.shots[1].active).toBe(true);expect(a.shots[2].active).toBe(true)});
  it('parry uses the original reflection multipliers',()=>{const {a,attack,x,y}=prepare(true);a.shot(x,y,-100,20,2,0,true);a.attack(attack,0);const s=a.shots[0];expect(s.active).toBe(true);expect(s.hostile).toBe(false);expect(s.vx).toBeCloseTo(140);expect(s.vy).toBeCloseTo(-28);expect(s.dmg).toBe(6);expect(s.life).toBe(2)});
});
