import {readFileSync} from 'node:fs';
import {it,expect} from 'vitest';
import {generateRegion} from '../src/world/generation';
import {BiomeHazards,cartInsideMouth,cartLampActive,cartLamps,hazardPlan,pendulumPosition,pendulumWarning,trackHeight} from '../src/world/biome-hazards';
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
},15000);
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
  expect(tr.tunnels).not.toBe(true);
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
it('warns before swinging, lets a roll dodge and cancels moving hazards in fights',()=>{
  const {g,p,h}=fixture(6),o=h.items.find(o=>o.kind==='pendulum')!,b=h.items.find(o=>o.kind==='boulder')!;
  g.setPosition([o.x,o.y]);
  for(let i=0;i<Math.floor(pendulumWarning*60);i++)h.step(g.arena,1/60);
  expect(o.state).toBe('warning');expect(p.hp).toBe(p.maxHp);
  for(let i=0;i<58;i++){p.roll=1;h.step(g.arena,1/60)}
  expect(p.hp).toBe(p.maxHp);
  p.roll=0;
  for(let i=0;i<80&&p.hp===p.maxHp;i++)h.step(g.arena,1/60);
  expect(p.hp).toBeLessThan(p.maxHp);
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

it('puts a real rail or downhill lane on the main route in both versions, with a working refuge',()=>{
  for(const id of [1,6])for(const layout of ['compact-flat-biome','compact-flat-biome-alt'] as const)for(const seed of [0,415,919,31749,31750,31751,4294967295]){
    const r=generateRegion(rules,id,seed,undefined,layout),v=hazardPlan(r).find(h=>h.track?.stop||h.track?.tunnels);
    expect(v?.kind,[id,layout,seed].join('/')).toBe(id===1?'cart':'boulder');
    const t=v!.track!,d=v!.dir;
    for(const [i,y] of t.ys.entries())expect(r.grid[y/32][Math.floor((t.start+32*i*d)/32)]).toBe('#');
    if(id===1){
      expect(t.rail).toBeDefined();
      expect(new Set(t.ys).size).toBeGreaterThan(1);
      expect(Math.abs(trackHeight(t,t.end)-t.ys.at(-1)!)).toBeCloseTo(0);
      for(let x=Math.min(t.start,t.end);x<=Math.max(t.start,t.end);x+=4){
        const y=trackHeight(t,x),floor=t.ys[Math.round(Math.abs(x-t.start)/32)];
        expect(y).toBeLessThanOrEqual(floor+.01);
        expect(floor-y).toBeLessThanOrEqual(42);
        expect(Math.abs(trackHeight(t,x+4)-y)).toBeLessThanOrEqual(1.601);
        for(const dx of [-28,-14,0,14,28]){
          expect(r.grid[Math.floor((y-53)/32)][Math.floor((x+dx)/32)]).toBe('.');
          expect(r.grid[Math.floor((y-21)/32)][Math.floor((x+dx)/32)]).toBe('.');
        }
      }
      expect(Math.abs(t.end-t.start)).toBeGreaterThanOrEqual(384);
      expect(t.tunnels).toBe(true);
      expect(cartLamps(t).length).toBeGreaterThanOrEqual(2);
      for(const end of [t.start,t.end])for(let dy=1;dy<=2;dy++)
        expect(r.grid[trackHeight(t,end)/32-dy][Math.floor(end/32)]).toBe('.');
    }
    else {
      expect(t.ys.at(-1)).toBeGreaterThan(t.ys[0]);
      const {x,y}=t.shelf!;
      expect(r.grid[y/32][Math.floor(x/32)]).toBe('=');
    }
  }
},20000);

it('a pendulum head and acid pool hurt enemies and do not hit twice in consecutive frames',()=>{
  for(const id of [2,6]){
    const {g,h,p}=fixture(id);
    const o=h.items.find(o=>o.kind===(id===2?'acid':'pendulum'))!;
    let x=o.x,y=o.y;
    if(id===6){
      o.state='moving';o.time=(Math.PI/2)/2.7-1/60;
      [x,y]=pendulumPosition({...o,time:o.time+1/60});
    }
    const a=g.arena;
    // Exploration already has a roster; use the actual actor implementation.
    const all=new Expedition(worldFixture(base,g.r,new URLSearchParams()),g.r);
    const enemy=all.arena.enemies.find(e=>!e.spec.boss)!;
    enemy.x=x-enemy.w/2;enemy.y=y+4-enemy.h;enemy.hp=enemy.maxHp;
    a.enemies.push(enemy);
    const before=enemy.hp;
    g.setPosition([o.x+75,o.y]);p.roll=1;
    h.step(a,1/60);
    expect(enemy.hp).toBeLessThan(before);
    const after=enemy.hp;h.step(a,1/60);expect(enemy.hp).toBe(after);
  }
});

it('reaches the main-route refuge with the ordinary double jump on both Fortress maps',()=>{
  for(const layout of ['compact-flat-biome','compact-flat-biome-alt'] as const){
    const r=generateRegion(rules,6,31749,undefined,layout),g=new Expedition(worldFixture(base,r,new URLSearchParams()),r);
    const h=g.hazards,p=g.arena.p,b=h.items.find(o=>o.kind==='boulder'&&o.track?.stop)!,tr=b.track!,s=tr.shelf!;
    g.arena.enemies.length=0;
    let escaped=false;
    for(const distance of [38,62,86,111,135,156]){
      for(const doubleAt of [12,16,20,24,28,32,36]){
        h.reset();const x=s.x-b.dir*distance;
        if((x-tr.start)*b.dir<84)continue;
        g.setPosition([x,tr.ys[Math.min(tr.ys.length-1,Math.round(Math.abs(x-tr.start)/32))]]);
        p.hp=p.maxHp;p.invuln=0;p.stun=0;p.airJump=1;p.coyote=.11;p.roll=0;
        b.state='warning';b.time=.25;
        const move=b.dir===1?'right':'left';let landed=false;
        for(let tick=0;tick<150;tick++){
          const held=new Set<typeof move|'jump'>(['jump']);
          if((s.x+15*b.dir-p.cx)*b.dir>8)held.add(move);
          const pressed=new Set<'jump'>();
          if(tick===0||tick===doubleAt)pressed.add('jump');
          g.arena.step(1/60,{held,pressed});h.step(g.arena,1/60);
          if(p.hp<=0)break;
          if(p.ground&&Math.abs(p.y+p.h-s.y)<5&&Math.abs(p.cx-s.x)<40&&p.jumps>0)landed=true;
          if(landed&&String(b.state)==='spent'){escaped=true;break}
        }
        if(escaped)break;
      }
      if(escaped)break;
    }
    expect(escaped,layout).toBe(true);
  }
});

it('runs periodically with the player far away, alternates mouths, and keeps distant warnings quiet',()=>{
  const r=generateRegion(rules,1,31749,undefined,'compact-flat-biome');
  const g=new Expedition(worldFixture(base,r,new URLSearchParams()),r),h=g.hazards,p=g.arena.p;
  const o=h.items.find(h=>h.track?.tunnels)!,tr=o.track!;
  const lo=Math.min(tr.start,tr.end),hi=Math.max(tr.start,tr.end);
  const lamps=cartLamps(tr);
  g.setPosition(r.start);g.arena.enemies.length=0;
  let dir=0;
  for(let n=0;n<2;n++){
    let wait=0;
    for(;wait<550&&o.state==='idle';wait++){
      h.step(g.arena,1/60);
      expect(h.notice).toBeUndefined();
      expect(g.arena.cues).not.toContain('trap_warning');
    }
    expect(wait).toBeGreaterThan(280);
    expect(o.state).toBe('warning');
    if(dir)expect(o.dir).toBe(-dir);
    dir=o.dir;
    expect(o.px).toBe(dir>0?lo:hi);
    expect(cartInsideMouth(o)).toBe(true);
    expect(lamps.some(x=>cartLampActive(o,x))).toBe(true);
    expect(lamps.some(x=>!cartLampActive(o,x))).toBe(true);
    expect(p.hp).toBe(p.maxHp);
    for(let i=0;i<45;i++)h.step(g.arena,1/60);
    expect(o.state).toBe('warning');
    expect(p.hp).toBe(p.maxHp);
    // Stand safely above the gallery; moving lights walk ahead of the wheels.
    g.setPosition(r.start);
    let farLit=false, visible=false, gradeTravel=false;
    for(let i=0;i<300&&String(o.state)!=='spent';i++){
      h.step(g.arena,1/60);
      farLit ||= cartLampActive(o,dir>0?lamps.at(-1)!:lamps[0]);
      visible ||= String(o.state)==='moving'&&!cartInsideMouth(o);
      expect(o.py).toBeCloseTo(trackHeight(tr,o.px));
      gradeTravel ||= Math.abs(trackHeight(tr,o.px+8)-trackHeight(tr,o.px-8))>2;
    }
    expect(farLit&&visible&&gradeTravel).toBe(true);
    expect(o.state).toBe('spent');
    expect(o.px).toBe(dir>0?hi:lo);
    expect(cartInsideMouth(o)).toBe(true);
    expect(lamps.every(x=>!cartLampActive(o,x))).toBe(true);
    for(let i=0;i<440;i++)h.step(g.arena,1/60);
    expect(o.state).toBe('idle');
  }
});

it('a main-route cart can be dodged yet still hits enemies on the tracks',()=>{
  const r=generateRegion(rules,1,415,undefined,'compact-flat-biome-alt');
  const g=new Expedition(worldFixture(base,r,new URLSearchParams()),r),h=g.hazards,p=g.arena.p,a=g.arena;
  const o=h.items.find(h=>h.track?.tunnels)!,tr=o.track!,x=(tr.start+tr.end)/2,y=tr.ys[Math.round(Math.abs(x-tr.start)/32)];
  const enemy=a.enemies.find(e=>!e.spec.boss)!;
  a.enemies.splice(0,a.enemies.length,enemy);
  g.setPosition([x,y]);enemy.x=x-enemy.w/2;enemy.y=y+4-enemy.h;enemy.hp=enemy.maxHp;
  h.step(a,1/60);
  for(let i=0;i<850&&(enemy.hp===enemy.maxHp||Math.abs(o.px-x)<100);i++){
    p.roll=1;h.step(a,1/60);
  }
  expect(enemy.hp).toBeLessThan(enemy.maxHp);
  expect(p.hp).toBe(p.maxHp);
});

it('gives a chance on entry but does not keep rolling for a player standing on the rails',()=>{
  let triggered=0,quiet=0;
  for(const seed of Array.from({length:18},(_,i)=>i)){
    const r=generateRegion(rules,1,seed,undefined,'compact-flat-biome');
    const g=new Expedition(worldFixture(base,r,new URLSearchParams()),r),h=g.hazards;
    const o=h.items.find(h=>h.track?.tunnels)!,tr=o.track!,x=(tr.start+tr.end)/2;
    g.setPosition([x,tr.ys[Math.round(Math.abs(x-tr.start)/32)]]);
    h.step(g.arena,1/60);
    if(o.state==='warning')triggered++;
    else{
      quiet++;
      for(let i=0;i<120;i++)h.step(g.arena,1/60);
      expect(o.state).toBe('idle');
    }
  }
  expect(triggered).toBeGreaterThan(0);
  expect(triggered).toBeLessThan(quiet);
},20000);
