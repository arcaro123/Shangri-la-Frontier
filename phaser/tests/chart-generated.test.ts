import {readFileSync} from 'node:fs';
import {expect,it} from 'vitest';
import {Chart} from '../src/ui/chart';
import {generateRegion} from '../src/world/generation';
import {biomeLayout,TILE} from '../src/world/region';

const rules=JSON.parse(readFileSync('public/fixture/world/rules.json','utf8'));
it('matches generated starts and portals on both routes, never leaking the exit',()=>{
  for(const seed of [17,31750,4294967295])for(let biome=0;biome<8;biome++)for(const n of [1,2] as const){
    const r=generateRegion(rules,biome,seed,undefined,biomeLayout(n)),m=new Chart(r),cleared=new Set<number>(),found=new Set<number>();
    const gate=(key=false)=>m.markers(...r.start,cleared,key).find(x=>x.kind==='exit'||x.kind==='locked');
    m.reveal(r.start[0],r.start[1]-27,found);
    const [emit]=m.markers(r.start[0],r.start[1]-27,cleared);
    expect(emit).toEqual({kind:'player',x:r.start[0]/TILE,y:(r.start[1]-27)/TILE});
    expect(gate()).toBeUndefined();
    m.revealArea(r.portal[0],r.portal[1]-28,found,6);
    expect(gate()).toBeUndefined();
    m.reveal(r.portal[0],r.portal[1]-28,found);
    expect(gate()?.y).toBe((r.portal[1]-24)/TILE);
    r.objects.forEach((o,i)=>{if(o.kind==='boss')cleared.add(i)});
    expect(gate(true)?.kind).toBe('exit');
    const restored=new Chart(r);
    restored.restore(m.save(),m.exitDiscovered);
    expect(restored.markers(...r.start,cleared,true)).toContainEqual(gate(true));
  }
},16000);
