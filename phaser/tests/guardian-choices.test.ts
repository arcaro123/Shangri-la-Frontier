import {readFileSync} from 'node:fs';
import {expect,it} from 'vitest';
import {adaptiveAttack,tacticalWeight,type Situation} from '../src/bosses/adaptive';
import {observeAttack} from '../src/bosses/attack-context';
import {bossPace} from '../src/bosses/progression';
import type {Fixture} from '../src/core/types';
import {Arena} from '../src/world/arena';

const base=JSON.parse(readFileSync('public/fixture/fixture.json','utf8')) as Fixture;
const room={left:0,right:950,floor:400};
const foe={x:248,y:304,w:100,h:96};
const track=(x:number,height=0,vx=0,ground=true)=>({x,y:400-40-height,w:32,h:40,ground,vx,vy:0});
function choices(boss:string,actions:string[],s:Situation,history:string[]=[]){
  const tally:Record<string,number>={};
  for(let i=0;i<64;i++){
    const attack=adaptiveAttack(boss,actions,history,s,(i+.5)/64);
    tally[attack]=(tally[attack]??0)+1;
  }
  return tally;
}
it('reads usable runway in the direction of the player, not simply distance to either wall',()=>{
  const besideWest={...foe,x:22};
  const towardOpen=observeAttack(besideWest,track(415),room);
  const towardWall=observeAttack(besideWest,track(-9),room);
  expect(towardOpen.nearWall).toBe(true);
  expect(towardOpen.observed?.runway).toBe(828);
  expect(towardWall.observed?.runway).toBe(22);
  expect(tacticalWeight('BlackKnight','bash',{...towardOpen,distance:250}))
    .toBeGreaterThan(tacticalWeight('BlackKnight','bash',{...towardWall,distance:250})*3);
});

it('switches bosses from low swings or shockwaves to actions that can actually reach a raised deck',()=>{
  const floor=observeAttack(foe,track(367),room),deck=observeAttack(foe,track(367,105),room);
  expect(deck.playerAirborne).toBe(false); // Standing on a platform still puts feet above the arena.
  expect(deck.observed?.height).toBe(105);
  const golem=['slam','throw','punch'];
  expect(choices('GolemBoss',golem,floor).punch).toBeGreaterThan(choices('GolemBoss',golem,deck).punch??0);
  expect(choices('GolemBoss',golem,deck).throw).toBeGreaterThan(53);
  const near=choices('BlackKnight',['combo','bash','leap'],floor),raised=choices('BlackKnight',['combo','bash','leap'],deck);
  expect(near.combo).toBeGreaterThan(raised.combo??0);
  expect(raised.leap).toBeGreaterThan(52);
});

it('distinguishes a blocked projectile lane from an open arc and devalues a leap under a low roof',()=>{
  const target=track(570);
  const clear=observeAttack(foe,target,room);
  const blocked=observeAttack(foe,target,{...room,clear:(ax,ay,bx,by)=>ay===by||ax===bx});
  const ceiling=observeAttack(foe,target,{...room,clear:(ax,_ay,bx)=>ax!==bx});
  expect(blocked.observed?.openShot).toBe(false);
  expect(blocked.observed?.groundLane).toBe(true);
  expect(tacticalWeight('ArchMage','barrage',blocked)).toBeLessThan(tacticalWeight('ArchMage','barrage',clear)*.25);
  expect(tacticalWeight('GhostBoss','vanish',blocked)).toBeGreaterThan(tacticalWeight('GhostBoss','vanish',clear));
  expect(ceiling.observed?.headroom).toBe(false);
  expect(tacticalWeight('SpiderQueen','pounce',ceiling)).toBeLessThan(tacticalWeight('SpiderQueen','pounce',clear)*.25);
});

it('reads visible movement direction without predicting a button press, and retains attack variety',()=>{
  const into=observeAttack(foe,track(460,0,-240),room);
  const out=observeAttack(foe,track(460,0,240),room);
  expect(tacticalWeight('BlackKnight','combo',into)).toBeGreaterThan(tacticalWeight('BlackKnight','combo',out)*1.7);
  const options=['combo','bash','leap'];
  const source=observeAttack(foe,track(475),room),history:string[]=[];
  for(let i=0;i<48;i++)history.push(adaptiveAttack('BlackKnight',options,history,source,((i*71)%97)/97));
  expect(new Set(history).size).toBe(3);
  expect(history.some((m,i)=>m===history[i-1]&&m===history[i-2])).toBe(false);
});

it('uses the situation at a real campaign guardian decision without advancing its warning or damage',()=>{
  function guard(height:number){
    const fixture={...base,actors:[{...base.bosses!.BlackKnight,arena:[0,base.width] as [number,number]}],guardianId:'BlackKnight'};
    const a=new Arena(fixture),e=a.enemies[0];
    a.bindGuardian(e,bossPace(5));
    const b=a.director!,p=a.p;
    e.x=fixture.width/2-e.w/2;e.y=fixture.floor-e.h;
    p.x=e.cx+64-p.w/2;p.y=fixture.floor-p.h-height;p.ground=true;p.vx=0;
    b.idle=0;b.random=()=>.35;
    b.step(1/60);
    expect(a.hazards).toHaveLength(0);
    expect(a.shots.filter(s=>s.active)).toHaveLength(0);
    const action=b.action;b.step(1/60);
    expect(b.tele).toBeGreaterThanOrEqual(.5+bossPace(5).warning);
    expect(a.hazards).toHaveLength(0);
    return action;
  }
  expect(guard(0)).toBe('combo');
  expect(guard(103)).toBe('leap');
});
