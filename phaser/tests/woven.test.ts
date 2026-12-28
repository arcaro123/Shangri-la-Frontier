import {readFileSync} from 'node:fs';
import {expect,it} from 'vitest';
import type {Action,Fixture} from '../src/core/types';
import {Player} from '../src/player/player';
import {Tiles} from '../src/physics/tiles';
import {Chart} from '../src/ui/chart';
import {generateRegion,maxSeed} from '../src/world/generation';
import type {Rules} from '../src/world/generation/room';
import {seeds,TILE,type Climb,type Region} from '../src/world/region';

const rules:Rules=JSON.parse(readFileSync('public/fixture/world/rules.json','utf8'));
const model:Fixture=JSON.parse(readFileSync('public/fixture/fixture.json','utf8'));
const f:Fixture={...model,movementProfile:'agile',modifiers:{...model.modifiers,doubleJump:false}};

// Travel every new stair with hitboxes, gravity, jump input and one-way
// collision. The driver never changes physics or rider positions mid-trip.
function climb(r:Region,s:Climb,up:boolean){
  const from=up?s.low:s.high,target=up?s.high:s.low;
  const p=new Player(f,{...f.player,x:s.x-f.player.w/2,y:from-f.player.h});
  const tiles=new Tiles(r.grid,TILE);
  let previous=new Set<Action>();
  for(let i=0;i<1400;i++){
    const feet=p.y+p.h;
    if(Math.abs(feet-target)<.05&&p.ground&&i>0)return;
    const held=new Set<Action>();
    if(up){
      if(p.ground&&!previous.has('jump')||previous.has('jump')&&p.vy<0)held.add('jump');
    }else if(target-feet>Math.max(3,Math.max(0,p.vy)/60+1))held.add('down');
    p.step(1/60,{held,pressed:new Set([...held].filter(k=>!previous.has(k)))},tiles,()=>{});
    previous=held;
  }
  throw Error('Seed '+r.seed+' biome '+r.id+' cannot '+(up?'ascend ':'descend ')+JSON.stringify(s)+' from '+(p.y+p.h));
}

for(const seed of [...seeds,0,42,maxSeed,424242])it('reconstructs and traverses the woven jump routes on '+seed,()=>{
  for(let id=0;id<8;id++){
    const r=generateRegion(rules,id,seed,undefined,'woven'),old=generateRegion(rules,id,seed);
    expect(r.climbs!.length).toBeGreaterThan(0);
    expect(r.lifts.length).toBe(id===1||id===6?1:0);
    expect(r.lifts.length).toBeLessThan(old.lifts.length);
    expect(r.grid).not.toEqual(old.grid);
    expect(r.main).toEqual(old.main);
    expect(r).toEqual(generateRegion(rules,id,seed,undefined,'woven'));
    for(const s of r.climbs!){
      climb(r,s,true);
      climb(r,s,false);
    }
  }
},30000);

it('does not clutter the map with discovered jump routes',()=>{
  const r=generateRegion(rules,1,31749,undefined,'woven'),c=new Chart(r),s=r.climbs![0];
  const empty=new Set<number>(),marks=()=>c.markers(...r.start,empty);
  c.reveal(s.x,s.high-16,empty);
  expect(c.seen(Math.floor(s.x/TILE),Math.floor((s.high-16)/TILE))).toBe(true);
  expect(marks().every(m=>['player','entry','locked','exit','chest','opened','bench'].includes(m.kind))).toBe(true);
});
