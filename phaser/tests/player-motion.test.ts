import {describe,it,expect} from 'vitest';
import {PlayerVisualMotion} from '../src/animations/player-motion';
const clips={run:13,jump:13,idle:9};
const player=()=>({x:100,vx:0,vy:0,face:1,ground:true,hp:100,roll:0,stun:0,attack:null,time:0,hitWall:0});
describe('Original player locomotion animation',()=>{
 it('starts on the first run cell and advances by actual distance',()=>{
  const m=new PlayerVisualMotion(),p=player(),dt=1/60;
  let old=m.before(p,dt);p.vx=250;p.x+=250/60;m.after(p,old,dt,0);
  expect(m.sample(p,clips)).toEqual({role:'run',index:1});
  for(let i=0;i<6;i++){old=m.before(p,dt);p.x+=250/60;m.after(p,old,dt,0)}
  expect(m.sample(p,clips).index).toBe(3);
  old=m.before(p,dt);p.vx=0;m.after(p,old,dt,0);expect(m.sample(p,clips).index).toBe(11);
 });
 it('selects landing compression and jump launch poses',()=>{
  const m=new PlayerVisualMotion(),p=player();p.ground=false;p.vy=550;
  const old=m.before(p,1/60);p.ground=true;p.vy=0;m.after(p,old,1/60,550);
  expect(m.sample(p,clips)).toEqual({role:'jump',index:2});
  p.ground=false;p.vy=-680;m.jump=.16;expect(m.sample(p,clips)).toEqual({role:'jump',index:3});
 });
 it('uses the original deterministic idle blink',()=>{
  const m=new PlayerVisualMotion(),p=player();p.time=3.63;
  expect(m.sample(p,clips)).toEqual({role:'idle',index:4});
 });
});
