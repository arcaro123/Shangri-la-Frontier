import {readFileSync} from 'node:fs';
import {expect,it,vi} from 'vitest';
import {combatProfile} from '../src/enemies/difficulty';
import {Expedition,worldFixture} from '../src/world/expedition';
import {generateRegion} from '../src/world/generation';
import type {RouteLayout} from '../src/world/region';

const base=JSON.parse(readFileSync('public/fixture/fixture.json','utf8'));
const rules=JSON.parse(readFileSync('public/fixture/world/rules.json','utf8'));
const layouts=['compact-flat-biome','compact-flat-biome-alt'] as const;
const none={held:new Set<never>(),pressed:new Set<never>()};
function fixture(id:number,route:RouteLayout='compact-flat-biome'){
 const region=generateRegion(rules,id,31750,undefined,route);
 return new Expedition(worldFixture(base,region,new URLSearchParams()),region);
}
it('relaxes only regular Crystal Cave patrol strikes and preserves field IDs and positions in both layouts',()=>{
 for(const layout of layouts){
   for(const id of [3,4,5]){
     const g=fixture(id,layout);
     expect(g.f.actors.length).toBe(g.r.enemies.length);
     for(const [i,s] of g.r.enemies.entries()){
       const adjusted=g.f.actors[i];
       const group=g.f.roster![s.id],original=combatProfile(g.f,(s.elite?group.elites:group.sizes)[s.size],s.level);
       const factor=id===4&&!s.elite&&!s.variant? .82:1;
       expect(adjusted.id).toBe('field-'+i);
       expect(adjusted.x+adjusted.w/2).toBe(s.x);
       expect(adjusted.y+adjusted.h).toBe(s.y);
       expect(adjusted.dmg).toBeCloseTo(original.dmg*factor);
       expect(adjusted.maxHp).toBeCloseTo(original.maxHp*(factor<1?.88:1));
       if(original.contact!==undefined)expect(adjusted.contact).toBeCloseTo(original.contact*factor);
     }
     expect(g.f.bosses).toEqual(base.bosses);
   }
 }
});
it('leaves room to react to a nearby falling crystal without cancelling attacks already in progress',()=>{
 const g=fixture(4),a=g.arena,h=g.hazards,o=h.items.find(o=>o.kind==='crystal')!;
 const [active,waiting]=a.enemies.filter(e=>e.spec.sheet==='spider').slice(0,2);
 a.enemies.splice(0,a.enemies.length,active,waiting);
 g.setPosition([o.x,o.y]);
 for(const e of [active,waiting]){e.x=o.x-e.w/2;e.y=o.y-e.h;e.ground=true;e.flying=false;e.enter('chase',0);e.cool=10}
 active.enter('windup',2);
 const prev=g.arena.p.hp;
 const step=vi.spyOn(waiting,'step');
 expect(h.crystalWindow(a,o.x,o.y)).toBe(false);
 g.step(1/60,none);
 expect(step.mock.lastCall?.[5]).toBe(true);
 o.state='warning';o.time=0;
 expect(h.crystalWindow(a,o.x,o.y+180)).toBe(false);
 g.step(1/60,none);
 expect(step.mock.lastCall?.[5]).toBe(false);
 expect(active.state).toBe('windup');
 expect(a.p.hp).toBe(prev);
 o.state='spent';g.step(1/60,none);
 expect(step.mock.lastCall?.[5]).toBe(true);
});

it('a hanging spider waits before announcing a fresh drop over the same warning',()=>{
 const g=fixture(4),a=g.arena,h=g.hazards,o=h.items.find(o=>o.kind==='crystal')!;
 const e=a.enemies.find(e=>e.spec.sheet==='spider')!;
 a.enemies.splice(0,a.enemies.length,e);a.enemyPolish=true;
 g.setPosition([o.x,o.y]);
 e.x=o.x-e.w/2;e.y=o.y-e.h-34;e.flying=true;e.anchorY=e.y-18;e.enter('hang',0);
 o.state='warning';o.time=0;
 g.step(1/60,none);
 expect(e.state).toBe('hang');expect(e.timer).toBe(0);
 o.state='spent';g.step(1/60,none);
 expect(e.state).toBe('hang');expect(e.timer).toBeGreaterThan(0);
});
