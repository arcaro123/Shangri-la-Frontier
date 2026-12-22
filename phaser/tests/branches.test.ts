import {readFileSync} from 'node:fs';
import {expect,it} from 'vitest';
import {Player} from '../src/player/player';
import {Tiles} from '../src/physics/tiles';
import type {Action,Fixture} from '../src/core/types';
import {generateRegion,maxSeed} from '../src/world/generation';
import type {Rules} from '../src/world/generation/room';
import {seeds,TILE,type Climb,type Region} from '../src/world/region';

const rules:Rules=JSON.parse(readFileSync('public/fixture/world/rules.json','utf8'));
const model:Fixture=JSON.parse(readFileSync('public/fixture/fixture.json','utf8'));
const f:Fixture={...model,movementProfile:'agile',modifiers:{...model.modifiers,doubleJump:false}};
const dt=1/60;

function pilot(r:Region,x:number,y:number){
  const tiles=new Tiles(r.grid,TILE),p=new Player(f,{...f.player,x:x-f.player.w/2,y:y-f.player.h});
  let previous=new Set<Action>();
  function input(held:Set<Action>){
    p.step(dt,{held,pressed:new Set([...held].filter(k=>!previous.has(k)))},tiles,()=>{});
    previous=held;
  }
  return {p,input,jumping:()=>previous.has('jump')};
}

function shaft(r:Region,s:Climb,up:boolean){
  const origin=up?s.low:s.high,target=up?s.high:s.low;
  const {p,input,jumping}=pilot(r,s.x,origin);
  for(let i=0;i<1300;i++){
    const feet=p.y+p.h,dy=target-feet;
    if(abs(dy)<.05&&(!s.bend||abs(p.cx-s.x)<18)&&p.ground&&i>0)return;
    const keys=new Set<Action>();
    if(s.bend){
      const look=Math.min(s.low,Math.max(s.high,feet+Math.sign(dy)*42));
      const t=(look-s.high)/(s.low-s.high);
      const x=s.x+Math.round(s.bend*Math.sin(Math.PI*t)**2)*TILE;
      if(abs(x-p.cx)>8)keys.add(x>p.cx?'right':'left');
    }
    if(up){
      if((p.ground&&!jumping())||(jumping()&&p.vy<0))keys.add('jump');
    }else if(dy>Math.max(3,Math.max(0,p.vy)*dt+1))keys.add('down');
    input(keys);
  }
  throw Error('Shaft '+r.seed+' / '+r.id+' '+JSON.stringify(s)+' / '+up+' stops at '+(p.y+p.h));
}
const abs=Math.abs;
function passage(r:Region,s:Climb,endX:number,endY:number){
  const {p,input,jumping}=pilot(r,s.x,s.low);
  for(let i=0;i<2100;i++){
    const dx=endX-p.cx,dy=endY-p.y-p.h;
    if(abs(dx)<8&&abs(dy)<3&&p.ground)return;
    const keys=new Set<Action>();
    if(abs(dx)>5)keys.add(dx>0?'right':'left');
    if((p.ground&&p.hitWall&&abs(dx)>10)||(jumping()&&p.vy<0&&(!['lateral','graded','compact'].includes(r.routeLayout??'')||p.y+p.h>endY-28)))keys.add('jump');
    if(abs(dx)<9&&dy>6)keys.add('down');
    input(keys);
  }
  throw Error('Gallery '+r.seed+' / '+r.id+' '+[s.x,s.low,endX,endY]+' stops at '+[p.cx,p.y+p.h]);
}

for(const seed of [...seeds,0,42,maxSeed,424242])it('walks branching routes deterministically on '+seed,()=>{
  for(let id=0;id<8;id++){
    const r=generateRegion(rules,id,seed,undefined,'branched'),old=generateRegion(rules,id,seed,undefined,'woven');
    expect(r.branches?.length,seed+' / '+id).toBeGreaterThanOrEqual(2);
    expect(r.branches?.length).toBeLessThanOrEqual(3);
    expect(r.lifts).toEqual(old.lifts);
    expect(r.main).toEqual(old.main);
    if(id!==2){expect(r.start).toEqual(old.start);expect(r.portal).toEqual(old.portal)}
    expect(r).toEqual(generateRegion(rules,id,seed,undefined,'branched'));
    for(const branch of r.branches!){
      const [x,y]=branch.chest;
      expect(r.objects.some(o=>o.kind==='chest'&&o.x===x*TILE+16&&o.y===y*TILE)).toBe(true);
      for(const s of branch.shafts){shaft(r,s,true);shaft(r,s,false)}
      const [a,b]=branch.shafts;
      // Both shafts are passable; between them the new gallery itself
      // is walkable with base movement, and the lateral reward is reachable.
      const level=(s:Climb)=>branch.floor.find(([x])=>x===Math.floor(s.x/TILE))![1]*TILE;
      const floors=[level(a),level(b)];
      for(let i=0;i<2;i++){
        const s=i?a:b;
        const feet=level(s);
        passage(r,{...s,low:feet},i?b.x:a.x,i?floors[1]:floors[0]);
        passage(r,{...s,low:feet},x*TILE+16,y*TILE);
      }
    }
  }
},30000);

for(const seed of seeds)it('keeps the lateral route level and its optional galleries playable on '+seed,()=>{
  for(let id=0;id<8;id++){
    const r=generateRegion(rules,id,seed,undefined,'lateral');
    const old=generateRegion(rules,id,seed,undefined,'branched');
    const points=[...r.main,'portal'].map(key=>r.points[key]);
    const direction=Math.sign(points[1][0]-points[0][0]);
    expect(points.slice(1).every(([x,y],i)=>direction*(x-points[i][0])>0&&abs(y-points[i][1])<=2)).toBe(true);
    expect(Math.max(...points.map(p=>p[1]))-Math.min(...points.map(p=>p[1]))).toBeLessThanOrEqual(3);
    expect(r.lifts).toEqual([]);
    expect(r.objects.filter(m=>m.kind==='boss').length).toBe(old.objects.filter(m=>m.kind==='boss').length);
    expect(r.objects.filter(m=>m.kind==='ambush').length).toBe(1);
    expect(r.secrets.length).toBeGreaterThan(0);
    expect(r.branches!.length).toBeGreaterThanOrEqual(1);
    expect(r.branches!.length+r.objects.filter(o=>o.kind==='chest'&&o.reward?.kind==='cells'&&o.reward.n===32+5*id).length).toBeGreaterThanOrEqual(2);
    for(const branch of r.branches!){
      for(const s of branch.shafts){shaft(r,s,true);shaft(r,s,false)}
      const [a,b]=branch.shafts;
      const [x,y]=branch.chest;
      const level=(s:Climb)=>branch.floor.find(([x])=>x===Math.floor(s.x/TILE))![1]*TILE;
      passage(r,{...a,low:level(a)},x*TILE+16,y*TILE);
      passage(r,{...a,low:level(a)},b.x,level(b));
    }
  }
},30000);

it('offers a balcony and a no-jump route beneath it',()=>{
  let found=0;
  for(let id=0;id<8;id++){
    const r=generateRegion(rules,id,seeds[0],undefined,'lateral');
    const patios=r.objects.filter(o=>o.kind==='chest'&&o.reward?.kind==='cells'&&o.reward.n===32+5*id);
    expect(patios.length,String(id)).toBeGreaterThan(0);
    for(const o of patios){
      const x=Math.floor(o.x/TILE),f=o.y/TILE,from=(x-10+.5)*TILE,through=(x+9+.5)*TILE;
      const under=pilot(r,from,(f+4)*TILE);
      for(let i=0;i<200&&under.p.cx<through;i++)under.input(new Set(['right']));
      expect(under.p.cx).toBeGreaterThanOrEqual(through);
      expect(under.p.y+under.p.h).toBe((f+4)*TILE);
      // One standard jump from each two-tile step reaches the balcony
      // without requiring a double jump or a build-specific unlock.
      for(const dir of [-1,1]){
        const upper=pilot(r,(x+dir*(dir<0?8:7)+.5)*TILE,(f+2)*TILE);
        let landed=false;
        for(let i=0;i<160;i++){
          const keys=new Set<Action>();
          if(abs(upper.p.cx-o.x)>6)keys.add(dir<0?'right':'left');
          if(i===1||upper.jumping()&&upper.p.vy<0)keys.add('jump');
          upper.input(keys);
          if(upper.p.ground&&abs(upper.p.y+upper.p.h-o.y)<1&&abs(upper.p.cx-o.x)<12){landed=true;break}
        }
        expect(landed).toBe(true);
      }
      found++;
    }
  }
  expect(found).toBeGreaterThanOrEqual(8);
});

for(const seed of [...seeds,0,42,maxSeed,424242])it('preserves the branched shape with shorter climbs on '+seed,()=>{
  for(let id=0;id<8;id++){
    const r=generateRegion(rules,id,seed,undefined,'graded');
    const old=generateRegion(rules,id,seed,undefined,'branched');
    expect(r.main).toEqual(old.main);
    expect(r.edges.filter(link=>link.every(k=>k!=='secret'&&k!=='portal'))).toEqual(old.edges.filter(link=>link.every(k=>k!=='secret'&&k!=='portal')));
    expect(r.main.map(key=>r.points[key][0])).toEqual(old.main.map(key=>old.points[key][0]));
    expect(new Set(r.main.map(key=>key[0])).size).toBeLessThan(r.main.length);
    const vertical=(v:Region)=>v.main.slice(1).map((b,i)=>Math.abs(v.points[b][1]-v.points[v.main[i]][1]));
    expect(Math.max(...vertical(r))).toBeLessThan(.82*Math.max(...vertical(old)));
    expect(r.lifts).toHaveLength(0);
    expect(r.branches!.length,seed+' / '+id).toBeGreaterThanOrEqual(2);
    for(const s of r.climbs!.filter(s=>!r.climbs!.some(t=>s!==t&&s.x===t.x&&t.high<=s.low&&s.high<=t.low))){
      const ys=[...s.decks.map(p=>p[1]),s.low/TILE];
      expect(Math.max(...ys.slice(1).map((y,i)=>y-ys[i]))).toBeLessThanOrEqual(2);
      shaft(r,s,true);
      shaft(r,s,false);
    }
    for(const branch of r.branches!){
      const [a,b]=branch.shafts;
      const [x,y]=branch.chest;
      const level=(s:Climb)=>branch.floor.find(([x])=>x===Math.floor(s.x/TILE))![1]*TILE;
      passage(r,{...a,low:level(a)},x*TILE+16,y*TILE);
      passage(r,{...a,low:level(a)},b.x,level(b));
    }
  }
},30000);

for(const seed of seeds)it('closes the gap between paths and avoids a straight drop on '+seed,()=>{
  for(let id=0;id<8;id++){
    const r=generateRegion(rules,id,seed,undefined,'compact');
    const before=generateRegion(rules,id,seed,undefined,'graded');
    const key=r.main.slice(1).map((b,i)=>[r.main[i],b]).filter(([a,b])=>a[0]===b[0]);
    expect(key.length).toBeGreaterThan(1);
    const vertical=(v:Region)=>key.reduce((sum,[a,b])=>sum+abs(v.points[a][1]-v.points[b][1]),0);
    expect(vertical(r)).toBeLessThan(vertical(before));
    expect(r.main).toEqual(before.main);
    expect(r.lifts).toHaveLength(0);
    expect(r.branches!.length,seed+' / '+id).toBeGreaterThanOrEqual(2);
    for(const branch of r.branches!){
      for(const s of branch.shafts){shaft(r,s,true);shaft(r,s,false)}
      const [a,b]=branch.shafts;
      const [x,y]=branch.chest;
      const level=(s:Climb)=>branch.floor.find(([x])=>x===Math.floor(s.x/TILE))![1]*TILE;
      passage(r,{...a,low:level(a)},x*TILE+16,y*TILE);
      passage(r,{...a,low:level(a)},b.x,level(b));
    }
    const s=r.climbs!.find(o=>o.bend&&r.grid[Math.floor((o.high+o.low)/(2*TILE))][Math.floor(o.x/TILE)]==='#')!;
    expect(s,seed+' / '+id).toBeDefined();
    const {p,input}=pilot(r,s.x,s.high);
    for(let i=0;i<80;i++)input(new Set(['down']));
    expect(p.y+p.h).toBeLessThan(s.low-2*TILE);
    shaft(r,s,false);
    shaft(r,s,true);
  }
},30000);
