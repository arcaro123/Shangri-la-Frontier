import {readFileSync} from 'node:fs';
import {expect,it} from 'vitest';
import type {Fixture,Input} from '../src/core/types';
import {Enemy} from '../src/enemies/enemy';
import {splitSlime} from '../src/enemies/jumpers';
import {Expedition,worldFixture} from '../src/world/expedition';
import {generateRegion} from '../src/world/generation';
import type {Rules} from '../src/world/generation/room';
import {compactLayout,mapVariant,seeds,TILE} from '../src/world/region';

const rules:Rules=JSON.parse(readFileSync('public/fixture/world/rules.json','utf8'));
const base:Fixture=JSON.parse(readFileSync('phaser-audit/fixture.json','utf8'));
const idle:Input={held:new Set(),pressed:new Set()};

it('gives both maps in each biome solid arenas with stair bays outside, and spaces the primary ledges',()=>{
  for(const seed of [...seeds,0,42,4294967295,2654435761,0x9900bb9d])for(let biome=0;biome<8;biome++)for(const type of [1,2] as const){
    const r=generateRegion(rules,biome,seed,undefined,compactLayout(type));
    const label=seed+' / '+biome+' / '+type;
    expect(mapVariant(r.routeLayout)).toBe(type);
    const arenas=r.objects.filter(o=>o.kind==='boss'||o.kind==='ambush');
    for(const o of arenas){
      const floor=r.grid[o.y/TILE].slice(o.left!/TILE,o.right!/TILE);
      expect(floor.length,label).toBeGreaterThan(15);
      expect([...floor].every(t=>t==='#'),label).toBe(true);
      expect([...r.grid[o.y/TILE-1].slice(o.left!/TILE,o.right!/TILE)].every(t=>t==='.'),label).toBe(true);
      for(const c of r.climbs!.filter(c=>c.routeX!==undefined&&(c.high===o.y||c.low===o.y))){
        expect(c.x<o.left!||c.x>o.right!,label).toBe(true);
      }
    }
    // Reach each room at feet level. This supplements the full physics
    // route run with a topology check of every optional ambush and refuge.
    const queue:number[]=[],seen=new Uint8Array(r.w*r.h);
    const add=(x:number,y:number)=>{
      const key=y*r.w+x;
      if(seen[key]||r.grid[y]?.[x]==='#'||r.grid[y]?.[x]===undefined)return;
      seen[key]=1;queue.push(key);
    };
    add(Math.floor(r.start[0]/TILE),r.start[1]/TILE-1);
    for(let i=0;i<queue.length;i++){
      const x=queue[i]%r.w,y=Math.floor(queue[i]/r.w);
      add(x-1,y);add(x+1,y);add(x,y-1);add(x,y+1);
    }
    for(const o of [...arenas,...r.objects.filter(o=>o.kind==='bench'||o.kind==='portal')])
      expect(seen[(o.y/TILE-1)*r.w+Math.floor(o.x/TILE)],label+' / '+o.kind).toBe(1);

    const ladders=r.climbs!.filter(c=>c.bend);
    for(const c of ladders){
      const landings=[...c.decks.map(p=>p[1]),c.low/TILE];
      const gaps=landings.slice(1).map((y,i)=>y-landings[i]);
      expect(Math.min(...gaps),label).toBeGreaterThanOrEqual(3);
      expect(Math.max(...gaps),label).toBeLessThanOrEqual(4);
      expect(c.decks.length,label).toBeLessThan(Math.ceil((c.low-c.high)/(2*TILE)));
    }
  }
},30000);

it('keeps combat wave bodies, flying enemies and split slimes inside both limits',()=>{
  const r=generateRegion(rules,0,seeds[0],undefined,compactLayout(2));
  const game=new Expedition(worldFixture(base,r,new URLSearchParams()),r);
  const a=game.arena,p=a.p;
  const room=r.objects.find(o=>o.kind==='ambush')!;
  game.setPosition([room.x,room.y]);
  p.invuln=300;
  game.step(1/60,idle);
  expect(game.active).toBe(room);
  const wave=a.enemies.filter(e=>e.encounterBounds);
  expect(wave.length).toBeGreaterThan(0);

  const contained=(e:Enemy)=>{
    expect(e.x).toBeGreaterThanOrEqual(room.left!);
    expect(e.x+e.w).toBeLessThanOrEqual(room.right!);
    expect(e.y).toBeGreaterThanOrEqual(room.ceiling!);
    expect(e.y+e.h).toBeLessThanOrEqual(room.y);
  };
  for(const side of [-1,1]){
    for(const e of wave){
      e.vx=side*14000;e.vy=-3600;e.stun=10;
      e.flying=side===1;
    }
    for(let i=0;i<32;i++){
      game.step(1/60,idle);
      for(const e of wave)contained(e);
    }
  }
  const spec=base.roster!.Slime.sizes.mitja;
  const e=new Enemy({...spec,id:'wave-test',x:room.right!-spec.w,y:room.y-spec.h},r.seed);
  e.encounterBounds=wave[0].encounterBounds;
  const children=splitSlime(e,a);
  expect(children.length).toBeGreaterThan(0);
  for(const c of children){
    expect(c.encounterBounds).toBe(e.encounterBounds);
    contained(c);
  }

  for(const e of wave)e.enter('dead',0);
  game.step(1/60,idle);
  expect(!game.active).toBe(true);
  expect(r.objects.some(o=>o.kind==='chest'&&o.x===room.x&&o.y===room.y)).toBe(true);
});
