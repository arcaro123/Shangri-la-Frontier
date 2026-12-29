import {readFileSync} from 'node:fs';
import {expect,it} from 'vitest';
import {generateRegion} from '../src/world/generation';
import {isRouteBoon} from '../src/world/generation/route-sites';
import {Sites,type Site} from '../src/world/sites';
import type {Region} from '../src/world/region';
import type {Arena} from '../src/world/arena';
const rules=JSON.parse(readFileSync('public/fixture/world/rules.json','utf8'));

it('fills core corridors in both maps of every biome with more dangers than boons, without crowding protected rooms',()=>{
 const stats=[];
 for(let id=0;id<8;id++)for(const route of ['compact-flat-biome','compact-flat-biome-alt'] as const)for(const seed of [0,415,31749,4294967295]){
  const r=generateRegion(rules,id,seed,undefined,route),scenes=r.sites!.filter(s=>s.mechanic);
  const boon=scenes.filter(isRouteBoon),danger=scenes.filter(s=>!isRouteBoon(s));
  stats.push([id,route,seed,danger.length,boon.length]);
  expect(danger.length,JSON.stringify(stats.at(-1))).toBeGreaterThanOrEqual(5);
  expect(boon.length,JSON.stringify(stats.at(-1))).toBeGreaterThanOrEqual(2);
  expect(danger.length).toBeGreaterThan(boon.length);
  for(const s of scenes){
   const col=s.x/32-.5,row=s.y/32;
   expect(r.grid[row][col]).toBe('#');
   expect(r.grid[row-1][col]).toBe('.');
   expect(r.objects.some(o=>['boss','ambush'].includes(o.kind)&&s.x>o.left!&&s.x<o.right!&&s.y<=o.y&&s.y>=o.ceiling!)).toBe(false);
  }
  expect(new Sites(r,0).states.map(s=>s.key)).toEqual(r.sites!.map(s=>s.key));
 }
},20000);

const setup=(mechanic:Site['mechanic'])=>{
 const scene:Site={mechanic,x:300,y:100,theme:'coves',warning:1,active:2,open:5,slow:.7,reward:13,
  name:'Prova',delay:.1,key:'scene',color:[1,2,3]};
 const region={sites:[scene]} as Region;
 const p={cx:300,cy:78,y:50,h:50,hp:50,maxHp:100,roll:0,flasks:0,maxFlasks:2,damage(){p.hp-=8;return true}};
 const a={p,cues:[],skills:{cooldowns:[0,0],refund(){}},tiles:{clear:()=>true}} as unknown as Arena;
 return {sites:new Sites(region,0),a,p};
};
it('telegraphs a nearby risk before it can hit, can jump and dodge, and only deals one hit per cycle',()=>{
 const {sites,a,p}=setup('frost');
 expect(sites.step(a,.15,false).message).toContain('Salta o esquiva');
 expect(a.cues).toEqual(['trap_warning']);
 sites.step(a,.5,false);expect(p.hp).toBe(50);
 p.y=10;
 sites.step(a,.6,false);expect(p.hp).toBe(50);
 p.y=50;p.roll=1;sites.step(a,.1,false);expect(p.hp).toBe(50);
 p.roll=0;expect(sites.step(a,.1,false).speed).toBe(.7);expect(p.hp).toBe(42);
 sites.step(a,.6,false);expect(p.hp).toBe(42);
 sites.step(a,2,true);expect(sites.states[0].phase).toBe('active');
 expect(sites.step(a,2,false).reward).toBe(13);
 expect(sites.step(a,.3,false).reward).toBeUndefined();
});
it('grants visible and rewarding safe boons once, with no hazard',()=>{
 const {sites,a,p}=setup('restorative');
 p.hp=p.maxHp;
 expect(sites.step(a,.1,false).reward).toBeUndefined();
 expect(sites.states[0].claimed).toBe(false);
 p.hp=50;
 expect(sites.step(a,.1,false).reward).toBe(13);
 expect(p.hp).toBe(64);
 expect(sites.step(a,.1,false).reward).toBeUndefined();
 expect(a.cues).toEqual([]);
});

it('explains the green restorative without claiming it or advertising it through stone',()=>{
 const {sites,a,p}=setup('restorative');
 p.hp=p.maxHp;
 expect(sites.aidHint(a)).toContain('Es reserva');
 expect(sites.states[0].claimed).toBe(false);
 p.cx=354;p.hp=60;
 expect(sites.aidHint(a)).toContain('recuperar vida');
 expect(sites.step(a,.1,false).reward).toBeUndefined();
 p.cx=390;
 expect(sites.aidHint(a)).toBe('');
 p.cx=300;
 a.tiles.clear=()=>false;
 expect(sites.aidHint(a)).toBe('');
 a.tiles.clear=()=>true;
 expect(sites.step(a,.1,false).reward).toBe(13);
 expect(sites.aidHint(a)).toBe('');
});
