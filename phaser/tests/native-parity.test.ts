import {readFileSync} from 'node:fs';
import {describe,it,expect} from 'vitest';
import {Tiles,Body} from '../src/physics/tiles';
import {Box,Weapon} from '../src/core/types';
import {advanceAttack,activeContact,attackDamage,createAttack,strikeBox} from '../src/combat/attack';
type Expected=Pick<Body,'x'|'y'|'vx'|'vy'|'ground'|'hitWall'|'hitCeiling'>;
type AttackEvent={box:number[];damage:number;face:number;kb:number};
type ShotEvent={damage:number;x:number;y:number;vx:number;vy:number};
type Trace={tile:number;grid:string[];movement:{initial:Body;steps:{vx:number;vy:number;dt:number;drop:boolean;expected:Expected}[]}[];
attacks:{weapon:Weapon;combo:number;face:number;rate:number;classDamage:number;comboBonus:number;start:Box;hz:number;samples:{t:number;finished:boolean;boxes:AttackEvent[];shots:ShotEvent[]}[]}[]};
const f=JSON.parse(readFileSync('phaser-audit/native-traces.json','utf8')) as Trace;
const close=(a:number,b:number,msg:string)=>expect(a,msg).toBeCloseTo(b,7);
describe('Reference candidate differential checks (not complete game parity)',()=>{
 it('matches 1296 native Body.move steps and collision flags',()=>{
  let count=0;for(const [i,c] of f.movement.entries()){
   const t=new Tiles(f.grid,f.tile),body={...c.initial};
   for(const [j,s] of c.steps.entries()){
    body.vx=s.vx;body.vy=s.vy;t.move(body,s.dt,s.drop);
    for(const k of ['x','y','vx','vy'] as const)close(body[k],s.expected[k],i+':'+j+':'+k);
    for(const k of ['ground','hitWall','hitCeiling'] as const)expect(body[k],i+':'+j+':'+k).toBe(s.expected[k]);count++;
   }
  }expect(count).toBe(1296)
 });
 it('matches 48 native attack timelines, box coordinates and base damage',()=>{
  let count=0;
  for(const c of f.attacks){
   const a=createAttack(c.weapon,c.combo,c.face);
   for(const [i,expected] of c.samples.entries()){
    const boxes:AttackEvent[]=[],shots:ShotEvent[]=[];
    const alive=advanceAttack(a,1/c.hz,c.rate,(attack,prev)=>{
     const w=attack.weapon,dmg=attackDamage(attack,c.classDamage,c.comboBonus);
     if(activeContact(attack,prev)){const b=strikeBox(c.start,attack);boxes.push({box:[b.x,b.y,b.w,b.h],damage:dmg,face:c.face,kb:w.kb})}
     else if(w.kind!=='melee'&&!attack.fired&&attack.t>=w.startup){attack.fired=true;shots.push({damage:dmg,x:c.start.x+c.start.w/2+c.face*26,y:c.start.y+c.start.h/2-6,vx:c.face*(w.speed??780),vy:0})}
    });
    const label=c.weapon.id+':'+c.combo+':'+c.face+':'+c.hz+':'+i;
    close(a.t,expected.t,label+' time');expect(!alive,label).toBe(expected.finished);
    expect(boxes.length,label+' boxes').toBe(expected.boxes.length);expect(shots.length,label+' shots').toBe(expected.shots.length);
    boxes.forEach((v,j)=>{v.box.forEach((n,k)=>close(n,expected.boxes[j].box[k],label));close(v.damage,expected.boxes[j].damage,label);close(v.kb,expected.boxes[j].kb,label);expect(v.face).toBe(expected.boxes[j].face)});
    shots.forEach((v,j)=>{for(const k of ['damage','x','y','vx','vy'] as const)close(v[k],expected.shots[j][k],label)})
   }count++;
  }expect(count).toBe(48)
 });
});
