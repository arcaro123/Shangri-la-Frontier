import {readFileSync} from 'node:fs';
import {expect,it} from 'vitest';
import {Journey} from '../src/campaign/journey';
import {fromQuery} from '../src/classes/loadout';
import {Legacy} from '../src/narrative/history';
import {check,restore,resumeQuery,revive,snapshot} from '../src/saves/snapshot';
import {curseDelay,equippedSkills,placeWeaponPillars} from '../src/world/chest-choice';
import {Expedition,worldFixture} from '../src/world/expedition';
import {generateRegion,spawnKeys} from '../src/world/generation';
import type {Landmark,Region} from '../src/world/region';

const read=(path:string)=>JSON.parse(readFileSync('public/fixture/'+path+'.json','utf8'));
const rules=read('world/rules'),catalog={f:read('fixture'),data:rules.campaign,book:read('home/home')};
const still={held:new Set<never>(),pressed:new Set<never>()};
function start(j?:Journey){
  const r=generateRegion(rules,0,415,undefined,'compact-flat-biome');
  return new Expedition(worldFixture(catalog.f,r,new URLSearchParams()),r,'',j);
}
function interact(g:Expedition,p:(o:Landmark)=>boolean){
  const i=g.r.objects.findIndex(p),o=g.r.objects[i];
  expect(o).toBeDefined();
  g.setPosition([o.x,o.y]);
  expect(g.use()).toBe(true);
  return {i,o};
}

it('drops an ability, lets the player leave it, and equips only an explicitly accepted slot',()=>{
  const g=start(),before=equippedSkills(g);
  const {i}=interact(g,o=>o.kind==='chest'&&o.reward?.kind==='skill');
  expect(g.pendingChest).toBeUndefined();
  expect(g.cleared.has(i)).toBe(true);
  expect(g.skillsOnGround).toHaveLength(1);
  expect(equippedSkills(g)).toEqual(before);
  const tick=g.arena.ticks;
  g.step(1/60,still);expect(g.arena.ticks).toBeGreaterThan(tick);
  const drop=g.skillsOnGround[0];
  g.setPosition([drop.x,drop.y]);
  expect(g.use()).toBe(true);expect(g.pendingChest?.index).toBe(i);
  g.cancelChest();
  expect(g.skillsOnGround).toEqual([drop]);expect(g.use()).toBe(true);
  g.arena.skills.cooldowns[0]=1.25;g.arena.skills.cooldowns[1]=2.5;
  expect(g.claimChest(1)).toBe(true);
  expect(g.claimChest(0)).toBe(false);
  expect(g.skillsOnGround).toHaveLength(0);
  expect(equippedSkills(g)).toEqual([before[0],drop.skill]);
  expect(g.arena.skills.cooldowns).toEqual([1.25,2.5]);
});

it('compares each pillar without consuming its group and locks the other two only on exchange',()=>{
  const g=start(),kit=g.arena.p.kit.slice(),before=equippedSkills(g);
  const pillars=g.weaponLoot.pillars;
  expect(pillars).toHaveLength(3);
  expect(new Set(pillars.map(d=>d.gear.id)).size).toBe(3);
  const i=pillars[0].pillar!;
  g.setPosition(g.r.start);
  g.weaponLoot.choose(pillars[0]);
  expect(g.weaponLoot.exchange(0)).toBe(false);
  g.weaponLoot.cancel();
  for(const d of pillars){
    g.setPosition([d.x,d.y]);
    expect(g.use()).toBe(true);
    expect(g.weaponLoot.selected).toBe(d);
    expect(g.pendingChest).toBeUndefined();
    g.weaponLoot.cancel();
    expect(g.cleared.has(i)).toBe(false);
  }
  expect(g.arena.p.kit).toEqual(kit);
  const choice=pillars[2],slot=choice.gear.id===kit[1]?1:0;
  expect(g.use()).toBe(true);
  expect(g.weaponLoot.exchange(slot)).toBe(true);
  expect(g.arena.p.kit[slot]).toBe(choice.gear.id);
  expect(g.weaponLoot.drops.map(d=>d.gear.id)).toEqual([kit[slot]]);
  expect(equippedSkills(g)).toEqual(before);
  expect(g.cleared.has(i)).toBe(true);
  for(const d of pillars){
    g.setPosition([d.x,d.y]);g.weaponLoot.choose(d);
    expect(g.weaponLoot.open(d)).toBe(false);
    expect(g.weaponLoot.exchange(slot)).toBe(false);
  }
});

it('preserves landmark indices and puts separated pillars on solid support across current routes',()=>{
  const counts:string[]=[];
  for(const layout of ['compact-flat-biome','compact-flat-biome-alt'] as const)for(let id=0;id<8;id++)for(const seed of [0,31749,31750,415,0xffffffff]){
    const r=generateRegion(rules,id,seed,undefined,layout),indices=r.objects.map(o=>[o.kind,o.id,o.x,o.y,spawnKeys.get(o)]);
    const picked=r.objects.filter(o=>o.reward?.pillars);
    if(picked.length!==1){counts.push([layout,id,seed].join('/'));continue}
    const {y,xs}=picked[0].reward!.pillars!,row=y/32;
    expect(xs[1]-xs[0]).toBe(96);
    expect(xs[2]-xs[1]).toBe(96);
    for(const x of xs){expect(r.grid[row][Math.floor(x/32)]).toBe('#');expect(r.grid[row-1][Math.floor(x/32)]).toBe('.')}
    placeWeaponPillars(r);
    expect(r.objects.filter(o=>o.reward?.pillars)).toEqual(picked);
    expect(r.objects.map(o=>[o.kind,o.id,o.x,o.y,spawnKeys.get(o)])).toEqual(indices);
  }
  expect(counts).toEqual([]);
  expect(generateRegion(rules,0,415).objects.some(o=>o.reward?.pillars)).toBe(false);
},40000);

it('restores the sealed set and the previous weapon after restarting',()=>{
  const j=new Journey(catalog.data);j.home=new Legacy(catalog.book);j.home.intro=true;
  const g=start(j),[d]=g.weaponLoot.pillars,region=structuredClone(g.r) satisfies Region;
  const slot=d.gear.id===g.arena.p.kit[1]?1:0,old=g.arena.p.kit[slot];
  g.setPosition([d.x,d.y]);expect(g.use()).toBe(true);
  expect(g.weaponLoot.exchange(slot)).toBe(true);
  const s=check(JSON.parse(JSON.stringify(snapshot(j,g))),catalog);
  const q=resumeQuery(s),g2=new Expedition(worldFixture(fromQuery(catalog.f,q),region,q),region,'',revive(s,catalog));
  restore(g2,s.run!);
  expect(g2.weaponLoot.pillars.every(p=>!g2.weaponLoot.open(p))).toBe(true);
  expect(g2.weaponLoot.drops.map(p=>p.gear.id)).toEqual([old]);
  expect(g2.arena.p.kit[slot]).toBe(d.gear.id);
});

it('restores a claimed skill and consumed chest while accepting the existing save shape',()=>{
  const j=new Journey(catalog.data);j.home=new Legacy(catalog.book);j.home.intro=true;
  const g=start(j),region=structuredClone(g.r) satisfies Region;
  const {i}=interact(g,o=>o.kind==='chest'&&o.reward?.kind==='skill');
  const drop=g.skillsOnGround[0];g.setPosition([drop.x,drop.y]);expect(g.use()).toBe(true);
  expect(g.claimChest(1)).toBe(true);
  const s=check(JSON.parse(JSON.stringify(snapshot(j,g))),catalog);
  const q=resumeQuery(s),g2=new Expedition(worldFixture(fromQuery(catalog.f,q),region,q),region,'',revive(s,catalog));
  restore(g2,s.run!);
  expect(g2.cleared.has(i)).toBe(true);
  expect(equippedSkills(g2)).toEqual(equippedSkills(g));
  expect(g2.pendingChest).toBeUndefined();
});

it('warns before a substantial curse burst and lets the player get out of the marked area',()=>{
  const g=start(),a=g.arena;
  const {o}=interact(g,x=>x.kind==='chest'&&!!x.reward?.curse);
  const danger=a.hazards.find(h=>h.visual==='chest-curse')!;
  expect(danger.delay).toBe(curseDelay);
  expect(a.enemies.some(e=>e.spec.id.startsWith('chest-'))).toBe(true);
  a.enemies.length=0;
  const hp=a.p.hp;
  for(let n=0;n<Math.floor((curseDelay-.05)*60);n++)a.step(1/60,still);
  expect(a.p.hp).toBe(hp);
  for(let n=0;n<14;n++)a.step(1/60,still);
  expect(hp-a.p.hp).toBeGreaterThan(14);
  const safe=start(),arena=safe.arena;
  const other=interact(safe,x=>x.kind==='chest'&&!!x.reward?.curse);
  // Escape into a separate room before the burst; no level-wide damage.
  safe.setPosition(safe.r.start);
  expect(Math.abs(other.o.x-arena.p.cx)).toBeGreaterThan(100);
  arena.enemies.length=0;
  const before=arena.p.hp;
  for(let n=0;n<75;n++)arena.step(1/60,still);
  expect(arena.p.hp).toBe(before);
  expect(Math.abs(o.x-danger.box().x)).toBeLessThan(100);
});

it('saves a chest opened without accepting the skill and restores the ground drop',()=>{
  const j=new Journey(catalog.data);j.home=new Legacy(catalog.book);j.home.intro=true;
  const g=start(j),region=structuredClone(g.r) satisfies Region;
  const {i}=interact(g,o=>o.kind==='chest'&&o.reward?.kind==='skill');
  const s=check(JSON.parse(JSON.stringify(snapshot(j,g))),catalog);
  const q=resumeQuery(s),g2=new Expedition(worldFixture(fromQuery(catalog.f,q),region,q),region,'',revive(s,catalog));
  restore(g2,s.run!);
  expect(g2.cleared.has(i)).toBe(true);expect(g2.skillsOnGround).toEqual(s.run!.skillsOnGround);
  const drop=g2.skillsOnGround[0];g2.setPosition([drop.x,drop.y]);
  expect(g2.use()).toBe(true);expect(g2.pendingChest?.skill).toBe(drop.skill);
});

it('limits ordinary chests and ember bonuses while preserving secret/ambush opt-ins',()=>{
  let total=0,weapons=0;
  const unexpected=[],ambushes=new Set<number>();
  for(const layout of ['compact-flat-biome','compact-flat-biome-alt'] as const)for(let id=0;id<8;id++)for(const seed of [0,31749,31750,415,0xffffffff]){
    const r=generateRegion(rules,id,seed,undefined,layout);
    const chests=r.objects.filter(o=>o.kind==='chest'&&o.reward?.expeditionCache);
    if(chests.length!==7)unexpected.push([layout,id,seed,chests.length]);
    expect(chests.filter(o=>o.reward?.bonusEmbers).length).toBeLessThanOrEqual(2);
    expect(chests.every(o=>o.reward?.kind==='weapon'||o.reward?.kind==='skill')).toBe(true);
    for(const [i,c] of chests.entries())for(const o of chests.slice(i+1))
      expect(Math.abs(c.x-o.x)>=155||Math.abs(c.y-o.y)>=112).toBe(true);
    const count=r.objects.filter(o=>o.kind==='ambush'&&!o.inactive).length;ambushes.add(count);
    expect(count).toBeLessThanOrEqual(2);
    total+=chests.length;weapons+=chests.filter(o=>o.reward?.kind==='weapon').length;
  }
  expect(unexpected).toEqual([]);
  expect([...ambushes].sort()).toEqual([0,1,2]);
  expect(weapons/total).toBeGreaterThan(.67);
  expect(weapons/total).toBeLessThan(.73);
},40000);


it('budgets seven chests and no more than two ambushes or ember bonuses across a full run',()=>{
  let total=0,weapons=0;
  for(const [i,path] of [[0,1,3,6,5],[0,2,4,7,5],[0,2,3,6,7,5],[0,1,4,7,6,5]].entries())
    for(const seed of [0,31749,31750,415,0xffffffff]){
      const journey=new Journey(catalog.data);journey.home=new Legacy(catalog.book);
      let count=0,ambush=0,ember=0;
      for(const id of path){
        const layout=i%2?'compact-flat-biome':'compact-flat-biome-alt',stage=journey.completed.size;
        const r=generateRegion(rules,id,seed,journey,layout);
        const chests=r.objects.filter(o=>o.kind==='chest'&&o.reward?.expeditionCache);
        count+=chests.length;
        ambush+=r.objects.filter(o=>o.kind==='ambush'&&!o.inactive).length;
        ember+=chests.filter(o=>o.reward?.bonusEmbers).length;
        total+=chests.length;weapons+=chests.filter(o=>o.reward?.kind==='weapon').length;
        if(stage===2){
          const resumed=generateRegion(rules,id,seed,new Journey(catalog.data),layout,{stage,
            events:r.events?.map(o=>({kind:o.kind,x:o.x,y:o.y,prop:o.prop}))});
          expect(resumed.objects.filter(o=>o.kind==='chest'&&o.reward?.expeditionCache)).toEqual(chests);
        }
        journey.completed.add(id);
      }
      expect(count).toBe(7);expect(ambush).toBeLessThanOrEqual(2);expect(ember).toBeLessThanOrEqual(2);
    }
  expect(weapons/total).toBeGreaterThan(.60);expect(weapons/total).toBeLessThan(.80);
},40000);

it('restores a previously earned ambush chest without aliasing an appended budgeted chest',()=>{
  const j=new Journey(catalog.data);j.home=new Legacy(catalog.book);j.home.intro=true;
  const g=start(j);
  const oldLength=g.r.objects.length;
  const base=g.r.objects.find(o=>o.kind==='chest'&&o.reward?.expeditionCache)!;
  // Simulate the insertion of a new generated ordinary chest after the old
  // structural landmarks, before the saved earned ambush reward indexes.
  g.r.objects.push({...base});
  g.r.extraCacheSlots=1;
  const ambush=g.r.objects.findIndex(o=>o.kind==='ambush'&&!!o.reward);
  const run=snapshot(j,g).run!;
  delete run.cacheBudget;
  run.cleared=[ambush,oldLength];
  restore(g,run);
  expect(g.r.objects[oldLength+1].kind).toBe('chest');
  expect(g.cleared.has(oldLength+1)).toBe(true);
  expect(g.cleared.has(oldLength)).toBe(false);
});
