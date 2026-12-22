import {readFileSync} from 'node:fs';
import {describe,expect,it} from 'vitest';
import type {Fixture,Input} from '../src/core/types';
import {GuardianFlow} from '../src/animations/guardian';
import {sampleGuardian} from '../src/animations/guardian-layer';
import {enemyPose} from '../src/animations/poses';
import {advanceSeal,Expedition,worldFixture} from '../src/world/expedition';
import {regionChoice,seeds,travelURL,type Landmark,type Region} from '../src/world/region';

const base=JSON.parse(readFileSync('phaser-audit/fixture.json','utf8')) as Fixture;
const idle:Input={held:new Set(),pressed:new Set()};
function boot(id:number,seed=31749,history=''){
  const r:Region=JSON.parse(readFileSync('phaser-audit/world/'+seed+'-'+id+'.json','utf8'));
  const f=worldFixture(base,r,new URLSearchParams());
  return new Expedition(f,r,history);
}
function tick(game:Expedition,count=1){
  for(let i=0;i<count;i++)game.step(1/60,idle);
}
// These checks isolate each encounter at its actual world coordinates.
// Traversal through the routes and lifts is tested independently.
function place(g:Expedition,x:number,feet:number){
  const p=g.arena.p;
  p.prevX=p.x=x-p.w/2;p.prevY=p.y=feet-p.h;
  p.vx=p.vy=0;p.ground=true;p.invuln=60;
}
function approach(g:Expedition,o:Landmark){
  place(g,o.x,o.y);
  tick(g);
}

describe('Exploration with the original layouts and combat actors',()=>{
  for(const seed of seeds)for(let id=0;id<8;id++)it(seed+' / '+id+' starts, binds every guardian and gates its exit',()=>{
    const game=boot(id,seed),{arena:a,r,f}=game,p=a.p;
    const bosses=r.objects.filter(o=>o.kind==='boss');
    expect(bosses).toHaveLength(id===5?2:1);
    expect(f.exploring).toBe(true);
    expect([p.cx,p.y+p.h]).toEqual(r.start);
    expect(a.enemies).toHaveLength(r.enemies.length);
    tick(game,2);
    expect(p.hp).toBe(p.maxHp);
    expect(game.unlocked).toBe(false);
    expect(game.active).toBeUndefined();
    for(const enemy of a.enemies){
      const pose=enemyPose(f,enemy);
      expect(f.art[pose.sheet]).toBeGreaterThan(pose.index);
    }
    const exit=r.objects.find(o=>o.kind==='portal')!;
    approach(game,exit);
    game.use();
    expect(game.departure).toBe(false);
    for(const [i,o] of bosses.entries()){
      approach(game,o);
      const controller=a.director??a.ogre;
      const e=controller.e,flow=new GuardianFlow();
      expect(game.active).toBe(o);
      expect(f.guardianId).toBe(o.id);
      expect(e.spec.arena).toEqual([o.left,o.right]);
      expect(f.floor).toBe(o.y);
      expect(game.use()).toBe(false);
      for(const [k,hp] of [1,.60,.25].entries()){
        e.hp=e.maxHp*hp;
        tick(game,4);
        expect(controller.phase()).toBe(k+1);
        const pose=a.director?sampleGuardian(a.director,flow).pose:enemyPose(f,e,a.guardian);
        expect(f.art[pose.sheet]).toBeGreaterThan(pose.index);
      }
      a.hit(e,e.maxHp*100,1,0,['magic']);
      tick(game);
      expect(e.dead).toBe(true);
      expect(game.active).toBeUndefined();
      expect(game.cleared.has(r.objects.indexOf(o))).toBe(true);
      expect(game.unlocked).toBe(i===bosses.length-1);
      tick(game);
      expect(game.active).toBeUndefined();
    }
    approach(game,exit);
    expect(game.use()).toBe(true);
    expect(game.departure).toBe(true);
    expect(base.guardianId).toBeUndefined();
    expect(base.actors).toHaveLength(4);
  });

  it('calls an empty cabin before riding it and releases the passenger on a middle floor',()=>{
    const g=boot(0),l=g.transit.lifts[0],p=g.arena.p;
    expect(l.stops).toHaveLength(3);
    place(g,l.x,l.low);
    expect(g.use(-1)).toBe(true);
    expect(g.transit.riding).toBe(false);
    tick(g,Math.ceil((l.low-l.high)*60/320)+2);
    expect(l.y).toBe(l.low);
    expect(g.use(-1)).toBe(true);
    expect(g.transit.riding).toBe(true);
    tick(g,Math.ceil((l.low-l.stops[1])*60/320)+2);
    expect(g.transit.riding).toBe(false);
    expect([p.cx,p.y+p.h]).toEqual([l.x,l.stops[1]]);
    expect(p.ground).toBe(true);
  });

  it('rests at the last bench, consumes loot once and retains the heart on retry',()=>{
    const g=boot(0),p=g.arena.p;
    const chest=g.r.objects.find(o=>o.reward?.kind==='cells')!;
    approach(g,chest);
    expect(g.use()).toBe(true);
    g.use();
    expect(g.cells).toBe(chest.reward!.n);
    const heart=g.r.objects.find(o=>o.kind==='heart')!,max=p.maxHp;
    approach(g,heart);p.hp=max-30;g.use();g.use();
    expect(p.maxHp).toBe(max+20);
    expect(p.hp).toBe(max+10);
    const bench=g.r.objects.filter(o=>o.kind==='bench').at(-1)!;
    approach(g,bench);
    p.hp=1;p.flasks=0;
    expect(g.use()).toBe(true);
    expect([p.hp,p.flasks]).toEqual([p.maxHp,p.maxFlasks]);
    approach(g,g.r.objects.find(o=>o.kind==='boss')!);
    expect(g.active?.kind).toBe('boss');
    p.hp=0;g.retry();tick(g);
    const revived=g.arena.p;
    expect([revived.cx,revived.y+revived.h]).toEqual([bench.x,bench.y]);
    expect(revived.hp).toBe(max+20);
    expect(g.active).toBeUndefined();
    expect(g.arena.guardian).toBeUndefined();
    approach(g,chest);g.use();
    expect(g.cells).toBe(chest.reward!.n);
  });

  it('spawns a single guard for each cursed chest and checks the five annex guards by native key',()=>{
    let locked=0;
    for(const seed of seeds)for(let id=0;id<8;id++){
      const g=boot(id,seed),a=g.arena;
      const cursed=g.r.objects.find(o=>o.reward?.curse)!;
      approach(g,cursed);
      const before=a.enemies.length;
      expect(g.use()).toBe(true);
      g.use();
      expect(a.enemies).toHaveLength(before+1);
      expect(a.enemies[before].spec.sheet).toBe('slime');
      const chest=g.r.objects.find(o=>o.reward?.vault_guard!==undefined);
      if(!chest)continue;
      locked++;
      approach(g,chest);
      const cells=g.cells;
      expect(g.prompt).toContain('Cofre tancat');
      expect(g.use()).toBe(false);
      expect(g.cells).toBe(cells);
      const guard=a.enemies[g.r.enemies.findIndex(e=>e.key===chest.reward!.vault_guard)];
      for(let hit=0;hit<2&&!guard.dead;hit++)a.hit(guard,guard.maxHp*100,1,0,['magic']);
      expect(g.prompt).toContain('Obre el cofre');
      expect(g.use()).toBe(true);
      expect(g.cells).toBe(cells+chest.reward!.n!);
    }
    expect(locked).toBe(5);
  });

  it('slows horizontal travel at an active site and keeps a claimed cache across retries',()=>{
    const g=boot(0),p=g.arena.p,site=g.sites.states[0];
    place(g,site.x,site.y);
    site.phase='active';site.t=1;
    g.step(1/60,{held:new Set(['right']),pressed:new Set(['right'])});
    expect(p.vx).toBeGreaterThan(0);
    expect(p.cx-site.x).toBeCloseTo(p.vx/60*site.slow);
    site.t=0;
    tick(g);
    expect(p.biomeSpeed).toBe(1);
    expect(g.cells).toBe(site.reward);
    g.retry();
    place(g,site.x,site.y);tick(g);
    expect(g.cells).toBe(site.reward);
  });

  it('does not respawn in a moving cabin after a retry',()=>{
    const g=boot(0),l=g.transit.lifts[0];
    place(g,l.x,l.high);
    expect(g.use(1)).toBe(true);tick(g,5);
    expect(g.transit.riding).toBe(true);
    g.retry();tick(g);
    expect(g.transit.riding).toBe(false);
    const p=g.arena.p;
    expect([p.cx,p.y+p.h]).toEqual(g.r.start);
  });

  it('holds an ambush through splits and revivals and releases it only once',()=>{
    const g=boot(0),o=g.r.objects.find(o=>o.kind==='ambush')!,a=g.arena;
    const before=a.enemies.length;
    a.p.flasks=0;
    approach(g,o);
    expect(g.active).toBe(o);
    expect(a.enemies.length-before).toBe(o.wave!.length);
    expect(g.use()).toBe(false);
    for(let i=0;i<5&&g.active;i++){
      for(const e of a.enemies.slice(before))if(!e.dead)a.hit(e,e.maxHp*100,1,0,['magic']);
      tick(g);
      expect(!!g.active).toBe(a.enemies.slice(before).some(e=>!e.dead));
    }
    expect(g.active).toBeUndefined();
    expect(g.cleared.has(g.r.objects.indexOf(o))).toBe(true);
    const after=a.enemies.length;
    tick(g,10);
    expect(a.enemies.length).toBe(after);
    expect(a.p.flasks).toBe(1);
    const chest=g.r.objects.at(-1)!;
    expect(chest).toMatchObject({kind:'chest',x:o.x,y:o.y,reward:o.reward});
    place(g,chest.x,chest.y);
    const cells=g.cells;
    expect(g.use()).toBe(true);
    g.use();
    expect(g.cells).toBe(cells+o.reward!.n!);
  });

  for(let id=0;id<8;id++)it('solves biome '+id+' and opens its return passage',()=>{
    const g=boot(id),m=g.r.mystery!;
    const visit=(name:string)=>approach(g,g.r.objects.find(o=>o.kind==='lore'&&o.id===name)!);
    expect(g.transit.found.size).toBe(0);
    visit('clue');
    expect(g.transit.found.size).toBeGreaterThan(0);
    expect(g.use()).toBe(true);
    expect(g.notice).toBe(m.clue);
    visit('return');
    expect(g.use()).toBe(false);
    if(m.rule==='switch'){
      expect(advanceSeal(m,[1],1)).toEqual({steps:[],solved:false,wrong:false});
    }else{
      visit('stone'+(m.answer[0]+1)%3);g.use();
      expect(g.steps).toEqual([]);
    }
    for(const digit of m.answer){
      visit('stone'+digit);
      expect(g.use()).toBe(true);
    }
    expect(g.solved).toBe(true);
    visit('return');
    expect(g.use()).toBe(true);
    expect(g.arena.p.cx).toBeCloseTo((g.r.secrets[0].mouth[0]+.5)*g.f.tile);
  });

  for(const id of [1,4,7])it('spawns the inner guardian on clear ground in biome '+id,()=>{
    for(const seed of seeds){
      const g=boot(id,seed),a=g.arena;
      const altar=g.r.objects.find(o=>o.kind==='lore'&&o.id==='vault')!;
      approach(g,altar);
      expect(g.use()).toBe(false);
      g.solved=true;
      const before=a.enemies.length;
      expect(g.use()).toBe(true);
      expect(a.enemies.length).toBe(before+1);
      const e=a.enemies[before],t=g.f.tile;
      for(let y=Math.floor(e.y/t);y<Math.ceil((e.y+e.h)/t);y++){
        for(let x=Math.floor(e.x/t);x<Math.ceil((e.x+e.w)/t);x++){
          expect(a.tiles.tile(x,y),seed+' at '+x+','+y).not.toBe('#');
        }
      }
      expect(a.tiles.solid(e.cx,e.y+e.h+1)).toBe(true);
      expect(g.use()).toBe(true);
      expect(a.enemies.length).toBe(before+1);
      // The skeleton can revive once.
      for(let n=0;n<2&&!e.dead;n++)a.hit(e,e.maxHp*100,1,0,['magic']);
      expect(e.dead).toBe(true);
      expect(g.use()).toBe(true);
      expect(g.cleared.has(g.r.objects.indexOf(altar))).toBe(true);
    }
  });

  it('keeps visited branches out of the route choices and separates travel from benchmark and duels',()=>{
    const g=boot(6,31751,'bad,0,1,3,7,3');
    expect(g.visited).toEqual([0,1,3,7,6]);
    expect(g.routes).toEqual([5]);
    const url=travelURL('https://vortex.test/juga/?duel=Knight&classe=mag&guardia=ArchMage&fase=2',5,31751,g.visited);
    const q=new URL(url).searchParams;
    expect(Object.fromEntries(q)).toEqual({classe:'mag',mon:'5',llavor:'31751',ruta:'0,1,3,7,6'});
    expect(regionChoice(q)).toEqual({id:5,seed:31751,variant:1});
    q.set('bench','1');
    expect(regionChoice(q)).toBeUndefined();
    expect(regionChoice(new URLSearchParams('mon=8'))).toBeUndefined();
    expect(regionChoice(new URLSearchParams('mon=0&llavor=42'))).toEqual({id:0,seed:42,variant:1});
  });
});

describe('Landmarks, galleries and biome interactions',()=>{
  it('reveals each monolith once and breaks a vein with a real melee swing',()=>{
    const g=boot(0);
    const objects=g.features.objects;
    for(const o of objects.filter(o=>o.kind==='monolith')){
      place(g,o.x,o.y);
      expect(g.use()).toBe(true);
      g.use();
    }
    expect(g.features.reveals).toHaveLength(3);
    expect(g.cells).toBe(30);
    const vein=objects.find(o=>o.kind==='vein')!;
    place(g,vein.x-42,vein.y);
    g.arena.p.face=1;
    for(let i=0;i<60;i++)g.step(1/60,{held:new Set(['attack']),pressed:new Set(i?[]:['attack'])});
    expect(vein.hits).toBe(1);
    expect(vein.done).toBe(true);
    expect(g.cells).toBe(42);
  });

  it('rides the mine carts in both directions',()=>{
    const g=boot(1),p=g.arena.p;
    const [a,b]=g.features.objects.filter(o=>o.kind==='cart');
    place(g,a.x,a.y);
    for(const stop of [b,a]){
      expect(g.use()).toBe(true);
      expect([p.cx,p.y+p.h]).toEqual([stop.x,stop.y]);
    }
  });

  for(const [seed,id,kind] of [[4,7,'tides'],[10,2,'glasshouse'],[17,1,'routes'],[40,5,'observatory']] as const){
    it('can leave, inspect or restore '+kind+' only once per visit',()=>{
      const g=boot(id,seed),o=g.features.objects.find(o=>o.ruin)!;
      expect(o.kind).toBe(kind);
      place(g,o.x,o.y);
      const step=g.arena.ticks;
      expect(g.use()).toBe(true);
      expect(g.features.choice).toBe(o);
      tick(g,10);
      expect(g.arena.ticks).toBe(step);
      g.features.resolve(2);
      expect(o.done).toBe(false);
      expect(g.use()).toBe(true);
      expect(g.features.resolve(1)).toContain('prou cel·les');
      expect(o.done).toBe(false);
      g.cells=o.ruin!.cost;
      const p=g.arena.p;
      p.hp=p.maxHp*.5;
      expect(g.features.resolve(1)).toBe('');
      expect([g.cells,g.features.fragments,o.restored,o.done]).toEqual([0,1,true,true]);
      if(kind==='glasshouse')expect(p.hp).toBeCloseTo(p.maxHp*.75);
      else expect(g.features.reveals).toHaveLength(1);
      g.retry();
      place(g,o.x,o.y);
      expect(g.use()).toBe(false);
      const fresh=boot(id,seed);
      place(fresh,o.x,o.y);
      fresh.use();
      expect(fresh.features.resolve(0)).toBe('');
      expect(fresh.features.fragments).toBe(0);
      expect(fresh.features.reveals[0].radius).toBe(8);
    });
  }

  for(let id=0;id<8;id++)it('keeps the chosen discipline only for this visit to biome '+id,()=>{
    const g=boot(id),altar=g.features.objects.find(o=>o.choices)!;
    place(g,altar.x,altar.y);
    expect(g.use()).toBe(true);
    expect(g.features.choice).toBe(altar);
    const choice=altar.choices![1].id;
    expect(g.features.resolve(1)).toBe('');
    expect(g.f.modifiers!.ranks?.[choice]).toBe(1);
    if(choice==='ritme')expect(g.arena.skills.modifiers.ritme).toBe(1);
    g.retry();
    expect(g.f.modifiers!.ranks?.[choice]).toBe(1);
    expect(boot(id).f.modifiers!.ranks?.[choice]??0).toBe(0);
  });
});
