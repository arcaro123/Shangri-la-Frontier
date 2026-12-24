import {readFileSync} from 'node:fs';
import {it,expect} from 'vitest';
import {generateRegion} from '../src/world/generation';
import {BiomeHazards,hazardPlan} from '../src/world/biome-hazards';
import {Expedition,worldFixture} from '../src/world/expedition';
const rules=JSON.parse(readFileSync('public/fixture/world/rules.json','utf8'));
const base=JSON.parse(readFileSync('public/fixture/fixture.json','utf8'));
const ids=[1,2,4,5,6];
const seeds=[31749,31750,415,919];
const variants=['compact-flat','compact-flat-alt'] as const;
it('places hazards across diverse real maps with deterministic positions',()=>{
  let found=0;
  for(const id of ids)for(const variant of variants)for(const seed of seeds){
    const r=generateRegion(rules,id,seed,undefined,variant),list=hazardPlan(r);
    expect(list.length).toBeGreaterThan(0);
    expect(hazardPlan(r)).toEqual(list);
    const pools=list.filter(o=>o.kind==='acid');
    if(id===2)expect(pools.length).toBeGreaterThanOrEqual(7);
    for(const o of list){
      expect(r.grid[o.y/32]?.[Math.floor(o.x/32)]).toBe('#');
      expect(Math.abs(o.x-r.start[0])>=160||Math.abs(o.y-r.start[1])>=100).toBe(true);
      if(o.kind==='boulder'){expect(o.track?.shelf).toBeDefined();found++}
    }
  }
  expect(found).toBeGreaterThan(0);
});
const none={held:new Set<never>(),pressed:new Set<never>()};
function fixture(id:number){
  const r=generateRegion(rules,id,31749,undefined,'compact-flat');
  const g=new Expedition(worldFixture(base,r,new URLSearchParams()),r);
  g.arena.enemies.length=0;
  return {r,g,p:g.arena.p,h:g.hazards};
}
it('acid is distributed across map sectors, hurts on contact, and has no lingering ticks',()=>{
  const {g,p,h,r}=fixture(2);
  const items=h.items.filter(o=>o.kind==='acid'),o=items[0];
  expect(new Set(items.map(o=>Math.floor(o.x/(r.w*32/5)))).size).toBe(5);
  for(const a of items)for(const b of items)if(a!==b)expect(Math.abs(a.x-b.x)).toBeGreaterThanOrEqual(160);
  g.setPosition([o.x,o.y]);
  h.step(g.arena,1/60);
  expect(p.hp).toBeLessThan(p.maxHp);
  const hp=p.hp;
  g.setPosition(r.start);
  for(let i=0;i<120;i++){p.invuln=0;h.step(g.arena,1/60)}
  expect(p.hp).toBe(hp);
});
it('warns before cart exit, follows one continuous level track, and shatters against solid wall',()=>{
  const {r,g,h}=fixture(1);
  const o=h.items[0],tr=o.track!;
  g.setPosition([o.x+84*o.dir,o.y]);
  h.step(g.arena,1/60);
  expect(o.state).toBe('warning');
  expect(o.px).toBe(o.x);
  for(let i=0;i<300;i++)h.step(g.arena,1/60);
  expect(o.state).toBe('spent');
  expect(o.px).toBe(tr.end+6*o.dir);
  expect(o.py).toBe(o.y);
  const end=Math.floor(tr.end/32)+o.dir;
  expect(r.grid[o.y/32-1][end]).toBe('#');
});
it('crystals use actual ceiling cells, distinct sizes, and stop forecasting after release',()=>{
  const {r,g,p,h}=fixture(4);
  expect(new Set(h.items.map(o=>o.size))).toEqual(new Set([20,36]));
  for(const o of h.items)expect(r.grid[o.roof/32-1][Math.floor(o.x/32)]).toBe('#');
  const o=h.items.find(o=>o.size===20)!;
  // Approach at 240 px/s; move the test actor into the measured warning band.
  for(let dx=28;dx<=195&&o.state==='idle';dx++){
    g.setPosition([o.x-dx*o.dir,o.y]);p.vx=240*o.dir;
    h.step(g.arena,1/60);
  }
  expect(o.state).toBe('warning');
  g.setPosition(r.start);
  const hp=p.hp;
  for(let i=0;i<100;i++)h.step(g.arena,1/60);
  expect(o.state).toBe('spent');
  expect(o.px).toBe(o.x);
  expect(p.hp).toBe(hp);
});
it('darkness grows on dwell and the lantern lets the player suppress it via the normal interaction',()=>{
  const {g,h,p}=fixture(5),o=h.items[0];
  g.setPosition([o.x,o.y]);
  for(let i=0;i<120;i++)h.step(g.arena,1/60);
  expect(p.hp).toBeLessThan(p.maxHp);
  g.setPosition([o.x-o.span+14,o.y]);
  expect(g.use()).toBe(true);
  expect(o.used).toBe(true);
  g.setPosition([o.x,o.y]);const hp=p.hp;
  for(let i=0;i<120;i++){p.invuln=0;h.step(g.arena,1/60)}
  expect(p.hp).toBe(hp);
});
it('boulder descends and kills on contact while any elevated landing stays safe',()=>{
  const {g,p,h}=fixture(6),o=h.items.find(o=>o.kind==='boulder')!,tr=o.track!;
  expect(tr.ys.at(-1)!).toBeGreaterThan(tr.ys[0]);
  expect(tr.shelf).toBeDefined();
  const shelf=tr.shelf!;
  o.state='moving';
  g.setPosition([shelf.x,shelf.y]);
  for(let i=0;i<360;i++)h.step(g.arena,1/60);
  expect(p.hp).toBe(p.maxHp);
  expect(o.state).toBe('spent');
  h.reset();o.state='moving';o.px=o.x;
  g.setPosition([o.x+46*o.dir,o.y]);
  for(let i=0;i<8;i++)h.step(g.arena,1/60);
  expect(p.hp).toBe(0);
});
it('pendulums are harmless and boss rooms or ambushes cancel moving hazards',()=>{
  const {g,p,h}=fixture(6),o=h.items.find(o=>o.kind==='pendulum')!,b=h.items.find(o=>o.kind==='boulder')!;
  g.setPosition([o.x,o.y]);
  for(let i=0;i<360;i++)h.step(g.arena,1/60);
  expect(p.hp).toBe(p.maxHp);
  b.state='moving';b.time=.6;
  g.encounter=g.r.objects.findIndex(o=>o.kind==='boss');
  expect(g.active?.kind).toBe('boss');
  g.step(1/60,none);
  expect(b.state).toBe('idle');
});
it('does not add a ramp or affect the three other biomes',()=>{
  for(const id of [0,3,7])expect(fixture(id).h.items).toEqual([]);
});
it('a player using ordinary double-jump movement can reach the elevated refuge before the stone',()=>{
  const {g,p,h}=fixture(6);
  const b=h.items.find(o=>o.kind==='boulder')!,tr=b.track!,s=tr.shelf!;
  let result=false;
  for(const distance of [38,62,86,111,135,156]){
    for(const doubleAt of [12,16,20,24,28,32,36]){
      h.reset();g.arena.enemies.length=0;
      const x=s.x-b.dir*distance;
      if((x-tr.start)*b.dir<84)continue;
      g.setPosition([x,tr.ys[Math.min(tr.ys.length-1,Math.round(Math.abs(x-tr.start)/32))]]);
      p.hp=p.maxHp;p.invuln=0;p.stun=0;p.airJump=1;p.coyote=.11;p.roll=0;
      b.state='warning';b.time=.25;
      const move=b.dir===1?'right':'left';
      let jumped=false;
      for(let tick=0;tick<150;tick++){
        const held=new Set<typeof move|'jump'>(['jump']);
        if((s.x+15*b.dir-p.cx)*b.dir>8)held.add(move);
        const pressed=new Set<'jump'>();
        if(tick===0||tick===doubleAt)pressed.add('jump');
        g.arena.step(1/60,{held,pressed});h.step(g.arena,1/60);
        if(p.hp<=0)break;
        if(p.ground&&Math.abs(p.y+p.h-s.y)<5&&Math.abs(p.cx-s.x)<40&&p.jumps>0)jumped=true;
        if(jumped&&String(b.state)==='spent'){result=true;break}
      }
      if(result)break;
    }
    if(result)break;
  }
  expect(result).toBe(true);
});
