import {readFileSync} from 'node:fs';
import {describe,expect,it} from 'vitest';
import {TILE,type Point,type Region} from '../src/world/region';
import type {Fixture} from '../src/core/types';

const base=JSON.parse(readFileSync('phaser-audit/fixture.json','utf8')) as Fixture;
const seeds=[31749,31750,31751];
const tile=(value:number)=>Math.floor(value/TILE);
const load=(seed:number,id:number):Region=>
  JSON.parse(readFileSync('public/fixture/world/'+seed+'-'+id+'.json','utf8'));

// Static connectivity for a 24×44 player. Ignore monsters and timing here.
// A one-tile step needs headroom on both sides. A one-way gallery needs a
// clear vertical path and at most three tiles of rise with a normal jump.
function reachable(r:Region){
  const found=new Set<number>(),queue:Point[]=[];
  const cell=(x:number,y:number)=>r.grid[y]?.[x]??'#';
  const open=(x:number,y:number)=>cell(x,y)==='.'||cell(x,y)==='=';
  const has=(x:number,y:number)=>found.has(y*r.w+x);
  function add(x:number,y:number){
    if(has(x,y)||!open(x,y-1)||!open(x,y-2)||!['#','='].includes(cell(x,y)))return;
    queue.push([x,y]);found.add(y*r.w+x);
  }
  add(tile(r.start[0]),tile(r.start[1]));
  for(let i=0;i<queue.length;i++){
    const [x,y]=queue[i];
    for(const dx of [-1,1])for(const dy of [-1,0,1]){
      const head=Math.min(y,y+dy)-2;
      if(open(x,head)&&open(x+dx,head))add(x+dx,y+dy);
    }
    for(const d of [-1,1])for(let n=1;n<=3;n++){
      const target=y+n*d;
      if(!open(x,d<0?target-2:target-1))break;
      add(x,target);
    }
    for(const l of r.lifts){
      if(tile(l.x)===x&&l.stops.includes(y*TILE))for(const stop of l.stops)add(x,tile(stop));
    }
  }
  return has;
}

describe('Installed expedition layouts',()=>{
  for(const seed of seeds)for(let id=0;id<8;id++)it(seed+' / '+id+' has accessible routes and landmarks',()=>{
    const r=load(seed,id),has=reachable(r);
    expect([r.seed,r.id]).toEqual([seed,id]);
    expect(r.grid).toHaveLength(r.h);
    expect(r.grid.every(row=>row.length===r.w&&/^[#.=S]+$/.test(row))).toBe(true);
    expect(r.points.portal).toEqual(r.portal.map(tile));
    for(const [key,[x,y]] of Object.entries(r.points))expect(has(x,y),key).toBe(true);
    const connected=new Set(['portal']);
    for(let i=0;i<Object.keys(r.points).length;i++)for(const [a,b] of r.edges){
      if(connected.has(a))connected.add(b);
      if(connected.has(b))connected.add(a);
    }
    expect([...connected].sort()).toEqual(Object.keys(r.points).sort());
    for(const lift of r.lifts){
      expect(lift.stops[0]).toBe(lift.high);
      expect(lift.stops.at(-1)).toBe(lift.low);
      for(const stop of lift.stops)expect(has(tile(lift.x),tile(stop))).toBe(true);
    }
    expect(r.secrets).toHaveLength(1);
    expect(r.objects.filter(o=>o.kind==='lore').map(o=>o.id)).toEqual(['clue','stone0','stone1','stone2','return','vault']);
    expect(r.objects.filter(o=>o.kind==='boss')).toHaveLength(id===5?2:1);
    for(const o of r.objects){
      if(o.kind!=='trap')expect(has(tile(o.x),tile(o.y)),o.kind+' '+o.id).toBe(true);
      if(o.kind==='boss')expect(base.bosses![o.id!]).toBeDefined();
    }
    for(const enemy of [...r.enemies,...r.objects.flatMap(o=>o.wave??[])]){
      const group=base.roster![enemy.id];
      expect((enemy.elite?group.elites:group.sizes)[enemy.size]).toBeDefined();
    }
  });

  it('changes the actual terrain for each seed while keeping the route graph between biomes',()=>{
    const next=[[1,2],[3,4],[3,4],[6,7],[6,7],[],[7,5],[6,5]];
    for(let id=0;id<8;id++){
      const maps=seeds.map(seed=>load(seed,id));
      expect(new Set(maps.map(m=>m.grid.join(''))).size).toBe(3);
      for(const m of maps)expect(m.next).toEqual(next[id]);
    }
  });
});
