import {readFileSync} from 'node:fs';
import {expect,it} from 'vitest';
import type {Action,Fixture} from '../src/core/types';
import {Journey} from '../src/campaign/journey';
import {Refuge} from '../src/campaign/refuge';
import {fromQuery} from '../src/classes/loadout';
import {generateRegion} from '../src/world/generation';
import type {Rules} from '../src/world/generation/room';
import {Expedition,worldFixture} from '../src/world/expedition';
import {hasFlatArenas,seeds,TILE,type RouteLayout} from '../src/world/region';

const rules:Rules=JSON.parse(readFileSync('public/fixture/world/rules.json','utf8'));
const base:Fixture=JSON.parse(readFileSync('phaser-audit/fixture.json','utf8'));

// Use route nodes as waypoints. The driver reads the simulation but only
// acts through movement, combat and interaction controls available in play.
// The player uses strong training gear to isolate route accessibility.
function walk(seed:number,n:number,sword:string,journey=new Journey(rules.campaign),routeLayout:RouteLayout='classic',fieldTactics=false){
  const armored=n===5||n===6, rest=n===5&&seed===31749;
  const distance=rest?72:armored?65:78;
  const r=generateRegion(rules,n,seed,journey,routeLayout);
  const q=new URLSearchParams('classe=tanc&j='+sword+'&k=tom_llamps&e=barrera&r=cura&mode=legend');
  const modern=routeLayout!=='classic',sparse=hasFlatArenas(routeLayout);
  const fixture=worldFixture({...fromQuery(base,q),movementProfile:'agile',weaponFootwork:modern},r,q);
  // The classic King's arena, like the modern routes, is a traversal
  // check; it gets the same training health without changing player balance.
  if(modern||n===5||n===7)fixture.modifiers={...fixture.modifiers,hearts:(fixture.modifiers?.hearts??0)+20};
  const g=new Expedition(fixture,r,[...journey.completed].join(','),journey,modern),a=g.arena,p=a.p;
  a.enemyPolish=fieldTactics;
  let last=new Set<Action>(),waypoint=1,timeout=0;
  const path=[...r.main,'portal'];
  let returning:[number,number]|undefined;
  let dropEdge:{x:number;from:number;waypoint:number}|undefined;
  const key=r.exitKey;
  let seekingKey=key?.node===r.main[0];
  const combatProgress=new Map<number,number>();
  for(let tick=0;tick<24000&&!g.departure;tick++){
    const keys=new Set<Action>();
    const current=path[waypoint],prev=path[waypoint-1];
    const [tx,ty]=r.points[current],x=(tx+.5)*TILE,y=ty*TILE;
    const dx=x-p.cx,dy=y-(p.y+p.h);
    const feet=p.y+p.h;
    const offsetDescent=routeLayout.startsWith('compact')&&r.points[prev][0]!==tx&&Math.abs(dx)<6*TILE&&dy>5
      ?r.climbs?.find(l=>l.bend&&l.x===x&&l.low===y&&l.high<=feet):undefined;
    const prevY=r.points[prev][1]*TILE;
    const via=sparse&&r.points[prev][0]===tx?r.climbs?.find(l=>(l.routeX??l.x)===x&&l.high===Math.min(y,prevY)&&l.low===Math.max(y,prevY)):undefined;
    if(returning&&Math.abs(returning[0]-p.cx)<10&&Math.abs(returning[1]-feet)<5&&p.ground){
      returning=undefined;timeout=0;
    }
    if(!returning&&timeout>900&&!g.active){
      const t=Math.floor(p.cx/TILE);
      const branch=(r.branches??[]).find(b=>{
        const i=t-b.floor[0][0],f=b.floor[i];
        if(f&&feet>(b.tops[i]+1)*TILE&&feet<=f[1]*TILE+2)return true;
        return b.shafts.some((s,j)=>Math.abs(p.cx-s.x)<3*TILE&&feet>s.high+6&&feet<s.low-6&&
          Math.abs(feet-b.ends[j][1]*TILE)>8);
      });
      if(branch){
        const [u,v]=[...branch.ends].sort((a,b)=>Math.abs(a[0]-t)-Math.abs(b[0]-t))[0];
        returning=[(u+.5)*TILE,v*TILE];
        timeout=0;
      }
    }
    if(p.hp<=0)throw Error('Defeated between '+prev+' and '+current);
    if(dropEdge&&(feet>dropEdge.from+22||dropEdge.waypoint!==waypoint||g.active))dropEdge=undefined;
    if(!dropEdge&&routeLayout.startsWith('compact')&&timeout>180&&!g.active&&p.ground&&dy>28&&Math.abs(dx)<6*TILE&&
      a.tiles.solid(p.cx,feet+2)){
      // Down only drops through one-way decks, never through an earth
      // shelf. Find a reachable lip and stay over it until below the shelf.
      for(let d=8;d<=6*TILE&&!dropEdge;d+=8)for(const dir of [-1,1]){
        const left=p.x+dir*d;
        if(!a.tiles.fits(p,left,p.y)||!a.tiles.fits(p,left,p.y+10))continue;
        if(!Array.from({length:d/8},(_,i)=>i*8).every(step=>a.tiles.fits(p,p.x+dir*step,p.y)))continue;
        dropEdge={x:p.cx+dir*d,from:feet,waypoint};break;
      }
    }
    if(p.hp<p.maxHp*.7&&!a.skills.cooldowns[1]&&!last.has('skill2'))keys.add('skill2');
    if(!a.skills.cooldowns[0]&&g.fighting&&!last.has('skill1'))keys.add('skill1');
    if(g.active){
      const e=g.active.kind==='ambush'
        ?a.enemies.filter(e=>!e.dead&&e.encounterBounds).sort((a,b)=>Math.hypot(a.cx-p.cx,a.cy-p.cy)-Math.hypot(b.cx-p.cx,b.cy-p.cy))[0]
        :(a.director??a.ogre).e;
      if(!e){g.step(1/60,{held:keys,pressed:new Set()});continue}
      if(n===7&&g.active.kind==='boss'){
        const lastHp=combatProgress.get(g.encounter)??e.maxHp;
        if(lastHp-e.hp>=e.maxHp*.10){
          combatProgress.set(g.encounter,e.hp);timeout=0;
        }
      }
      const dd=e.cx-p.cx,vert=e.cy-p.cy;
      const dist=Math.abs(dd);
      if(dist>distance||dd*p.face<0)keys.add(dd>0?'right':'left');
      if(timeout>300&&g.active.kind==='boss'&&e.spec.sheet==='ogre'&&vert< -90&&dist<195){
        // Reach a guardian stranded on an upper ledge with both jumps.
        if(p.ground&&!last.has('jump')||!p.ground&&p.airJump>0&&p.vy>=-45&&!last.has('jump')||
          last.has('jump')&&p.vy<(p.airJump>0?-65:0))keys.add('jump');
      }else if(p.ground&&vert< -100&&dist<170||last.has('jump')&&p.vy<0)keys.add('jump');
      if(dd*p.face>=-3){
        if(dist<(armored?88:95)&&Math.abs(vert)<e.h/2+40)keys.add('attack');
        else if(dist<=256&&Math.abs(vert)<140&&(p.ammo.tom_llamps??6)>=1)keys.add('attack2');
      }
      // If the route driver keeps attacking into the Knight's shield,
      // dodge through to the other side instead of looping into his guard.
      if(timeout>1200&&a.director?.block&&dist<90&&p.rollCd===0&&!last.has('dash')){
        keys.delete('attack');keys.delete('attack2');
        keys.add(dd>=0?'right':'left');keys.add('dash');
      }
    }else if(!g.transit.riding&&seekingKey&&key&&!g.hasExitKey){
      if(g.prompt.includes('Agafa la clau del bioma')){
        expect(g.use()).toBe(true);
        expect(g.hasExitKey).toBe(true);
        seekingKey=false;timeout=0;
      }else if(Math.abs(key.x-p.cx)>7)keys.add(key.x>p.cx?'right':'left');
    }else if(!g.transit.riding&&dropEdge){
      const offset=dropEdge.x-p.cx;
      if(Math.abs(offset)>3)keys.add(offset>0?'right':'left');
      keys.add('down');
    }else if(!g.transit.riding&&returning){
      const [rx,ry]=returning,sx=rx-p.cx,sy=ry-feet;
      if(Math.abs(sx)>7)keys.add(sx>0?'right':'left');
      if((p.ground&&!last.has('jump')&&(Math.abs(sx)<12&&sy<-4||!!p.hitWall))||(last.has('jump')&&p.vy<0))keys.add('jump');
      if(Math.abs(sx)<10&&sy>Math.max(3,Math.max(0,p.vy)/60+1))keys.add('down');
    }else if(!g.transit.riding){
      if(Math.abs(dx)<9&&Math.abs(dy)<5&&p.ground){
        if(current==='portal'){g.use();if(g.departure)break}
        else if(key?.node===current&&!g.hasExitKey){seekingKey=true;timeout=0}
        else {waypoint++;timeout=0}
      }else if(via&&Math.abs(dy)>5){
        const {high,low}=via;
        const look=Math.min(low,Math.max(high,feet+Math.sign(dy)*42));
        const t=(look-high)/(low-high);
        const entering=feet<=high+5&&dy>0||feet>=low-5&&dy<0;
        const target=entering?via.x:via.x+Math.round((via.bend??0)*Math.sin(Math.PI*t)**2)*TILE;
        if(Math.abs(target-p.cx)>8)keys.add(target>p.cx?'right':'left');
        if(dy<-5&&Math.abs(target-p.cx)<5*TILE){
          if(p.ground&&!last.has('jump')||!p.ground&&p.airJump>0&&p.vy>=-45&&!last.has('jump'))keys.add('jump');
          if(last.has('jump')&&(p.vy<-45||p.airJump===0)&&p.vy<0)keys.add('jump');
        }else if(dy>0&&(!entering||Math.abs(target-p.cx)<3*TILE)&&dy>Math.max(3,Math.max(0,p.vy)/60+1))keys.add('down');
      }else if(r.points[prev][0]===tx&&Math.abs(dx)<(routeLayout.startsWith('compact')?7*TILE:14)&&Math.abs(dy)>5){
        const climb=r.climbs?.find(l=>l.x===x&&l.high===Math.min(y,r.points[prev][1]*TILE)&&l.low===Math.max(y,r.points[prev][1]*TILE));
        if(climb?.bend){
          const look=Math.min(climb.low,Math.max(climb.high,feet+Math.sign(dy)*42));
          const t=(look-climb.high)/(climb.low-climb.high);
          const target=x+Math.round(climb.bend*Math.sin(Math.PI*t)**2)*TILE;
          if(Math.abs(target-p.cx)>8)keys.add(target>p.cx?'right':'left');
        }
        if(!climb){if(Math.abs(dy)>64&&p.ground)g.use(Math.sign(dy))}
        else if(dy<-5&&p.ground&&!last.has('jump'))keys.add('jump');
        else if(dy>0&&dy>Math.max(3,Math.max(0,p.vy)/60+1))keys.add('down');
      }else if(routeLayout.startsWith('compact')&&r.points[prev][0]!==tx&&Math.abs(dx)<6*TILE&&dy< -5&&r.climbs?.some(l=>
        l.x===x&&l.high===y&&l.low>=feet-2&&l.bend)){
        // A fight can knock the driver down the adjacent connector. Walk
        // back up its curved ledges to regain the original waypoint.
        const lower=r.climbs.find(l=>l.x===x&&l.high===y&&l.low>=feet-2&&l.bend)!;
        const t=Math.max(0,Math.min(1,(feet-42-lower.high)/(lower.low-lower.high)));
        const target=x+Math.round(lower.bend!*Math.sin(Math.PI*t)**2)*TILE;
        if(Math.abs(target-p.cx)>8)keys.add(target>p.cx?'right':'left');
        if(p.ground&&!last.has('jump'))keys.add('jump');
      }else if(offsetDescent){
        // The side stair can start off-centre. Follow the bent shaft
        // down instead of jumping back onto the shelf it goes around.
        const lower=offsetDescent;
        const t=Math.max(0,Math.min(1,(feet+42-lower.high)/(lower.low-lower.high)));
        const target=x+Math.round((lower.bend??0)*Math.sin(Math.PI*t)**2)*TILE;
        if(Math.abs(target-p.cx)>7)keys.add(target>p.cx?'right':'left');
        keys.add('down');
      }else if(modern&&r.points[prev][0]!==tx&&Math.abs(dx)<14&&dy>5&&r.climbs?.some(l=>
        l.x===x&&l.low>=y&&l.high<=feet)){
        if(dy>Math.max(3,Math.max(0,p.vy)/60+1))keys.add('down');
      }else if(Math.abs(dx)>5)keys.add(dx>0?'right':'left');
      if(p.ground&&p.hitWall&&Math.abs(dx)>20&&!offsetDescent)keys.add('jump');
      if(!via&&last.has('jump')&&p.vy<0)keys.add('jump');
    }
    if(!g.transit.riding&&!g.active){
      if(g.prompt.includes('Descansa')||g.prompt.includes('Cor de vida'))g.use();
      if(Math.abs(dx)>155&&p.ground&&p.rollCd===0&&g.fighting)keys.add('dash');
    }
    if(!g.transit.riding&&p.hp<p.maxHp*.58&&p.flasks>0&&!p.attack&&!keys.has('skill2')&&p.ground){
      keys.clear();keys.add('heal');
    }
    if(rest&&!g.active&&waypoint===path.length-2&&Math.abs(dx)>1600&&p.ground&&p.hp<p.maxHp*.95){
      if(!g.fighting)keys.clear();
      if(!a.skills.cooldowns[1])keys.add('skill2');
    }
    const fracture=a.hazards.find(h=>h.visual==='demolition'&&((h.delay??0)>0||h.life>.0));
    if(fracture){
      const box=fracture.box(),boss=a.director!;
      const [left,right]=boss.arena,margin=p.w*.5+7;
      const escapes=[box.x-margin,box.x+box.w+margin].filter(x=>x>=left+margin&&x<=right-margin);
      keys.clear();
      if(p.cx+p.w/2>box.x-2&&p.cx-p.w/2<box.x+box.w+2&&escapes.length){
        const x=escapes.reduce((a,b)=>Math.abs(a-p.cx)<Math.abs(b-p.cx)?a:b);
        keys.add(x>p.cx?'right':'left');
      }
    }
    if(++timeout>6500)throw Error('Stuck between '+prev+' and '+current+' at '+p.cx+', '+p.cy);
    g.step(1/60,{held:keys,pressed:new Set([...keys].filter(k=>!last.has(k)))});
    last=keys;
  }
  expect(p.hp).toBeGreaterThan(0);
  expect(g.hasExitKey).toBe(!!key);
  expect(g.unlocked).toBe(true);
  expect(g.departure).toBe(true);
  return g;
}

for(const seed of seeds)for(let n=0;n<8;n++)it('walks '+seed+' / '+n+' from entry to portal',()=>{
  walk(seed,n,n===5||n===6?'gran':'guadanya');
},30000);

for(const seed of seeds)it('carries gear, mutations and route bonuses through five biomes on '+seed,()=>{
  const journey=new Journey(rules.campaign),route=[0,1,3,6,5];
  for(const [index,n] of route.entries()){
    const g=walk(seed,n,'gran',journey);
    expect(g.visited).toEqual(route.slice(0,index+1));
    expect(g.arena.p.kit).toEqual(['gran','tom_llamps']);
    if(n===5){
      expect(g.routes).toEqual([]);
      expect(g.f.modifiers?.mutations).toEqual(['duel','guard','focus']);
      expect(g.f.modifiers?.relics).toContain('memory');
      expect(g.cells).toBeGreaterThanOrEqual(80);
      expect(g.arena.p.maxHp).toBeGreaterThanOrEqual(158);
      break;
    }
    const home=new Refuge(g);
    expect(home.confirm(['duel','guard','focus'])).toBe('');
    if(!journey.equipped.has('memory'))expect(journey.relic('memory')).toBe('');
    expect(home.leave(route[index+1])).toBe(true);
  }
},30000);

for(const seed of seeds)for(let n=0;n<8;n++)it('walks woven '+seed+' / '+n+' from entry to portal',()=>{
  walk(seed,n,n===5||n===6?'gran':'guadanya',undefined,'woven');
},30000);

for(const seed of seeds)for(let n=0;n<8;n++)it('walks branching '+seed+' / '+n+' from entry to portal',()=>{
  walk(seed,n,n===5||n===6?'gran':'guadanya',undefined,'branched');
},30000);

for(const seed of seeds)for(let n=0;n<8;n++)it('walks lateral '+seed+' / '+n+' from entry to portal',()=>{
  walk(seed,n,n===5||n===6?'gran':'guadanya',undefined,'lateral');
},30000);

for(const seed of seeds)for(let n=0;n<8;n++)it('walks graded '+seed+' / '+n+' from entry to portal',()=>{
  walk(seed,n,n===5||n===6?'gran':'guadanya',undefined,'graded');
},30000);

for(const seed of seeds)for(let n=0;n<8;n++)it('walks compact '+seed+' / '+n+' from entry to portal',()=>{
  walk(seed,n,n===5||n===6?'gran':'guadanya',undefined,'compact');
},30000);

for(const seed of seeds)for(let n=0;n<8;n++)it('walks compact alternate '+seed+' / '+n+' from entry to portal',()=>{
  walk(seed,n,n===5||n===6?'gran':'guadanya',undefined,'compact-alt');
},30000);

for(const seed of seeds)for(let n=0;n<8;n++)for(const type of ['compact-flat','compact-flat-alt'] as const)it('walks '+type+' '+seed+' / '+n+' from entry to portal',()=>{
  walk(seed,n,n===5||n===6?'gran':'guadanya',undefined,type);
},30000);

// Test the new biome-shaped layouts through the real movement driver.
for(let n=0;n<8;n++)for(const type of ['compact-flat-biome','compact-flat-biome-alt'] as const)
  it('walks themed '+type+' / '+n+' from entry to portal',()=>{
    walk(31749,n,n===5||n===6?'gran':'guadanya',undefined,type,true);
  },30000);
