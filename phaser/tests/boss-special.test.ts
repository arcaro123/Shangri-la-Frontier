import {readFileSync} from 'node:fs';
import {describe,it,expect} from 'vitest';
import type {Director} from '../src/bosses/director';
import {Special} from '../src/bosses/special';

type Segment=[phase:number,frames:number,gate:string,x:number,y:number,clear:boolean];
type Trace={profile:[string,string,number,number,number];runs:{fracture:number;segments:Segment[];events:unknown[][]}[]};
const cases=JSON.parse(readFileSync('phaser-audit/special-traces.json','utf8')) as Record<string,Trace>;

// Supply only the director's inputs to this scheduler. The native sampler also
// holds the actors fixed during each segment and records raw player.hurt calls.
function replay(kind:string,run:Trace['runs'][number]){
  const s=new Special(kind),events:unknown[][]=[];
  for(const [index,[phase,frames,gate,cx,cy,clear]] of run.segments.entries()){
    const cues:string[]=[],bursts:number[][]=[],hits:[number,number,string][]=[];
    const b={
      phase:()=>phase,phaseChange:Number(gate==='phase'),idle:0,
      script:gate==='script'?true:null,tele:Number(gate==='tele'),swing:Number(gate==='swing'),
      arena:[0,640],floor:288,e:{cx:380,dead:false},
      a:{f:{fracture:run.fracture},cues,tiles:{clear:()=>clear},
         impact:(x:number,y:number)=>bursts.push([x,y]),
         p:{cx,cy,damage:(amount:number,x:number)=>hits.push([amount,x,s.label])}}
    } as unknown as Director;
    for(let frame=0;frame<frames;frame++){
      cues.length=bursts.length=hits.length=0;
      b.idle=0;
      const busy=s.busy;
      s.tick(b,1/60);
      if(frame%30&&frame!==frames-1&&busy===s.busy&&!cues.length&&!bursts.length&&!hits.length)continue;
      events.push([index,frame,s.busy,s.cool,s.warning,s.pulse,s.rest,s.chain,s.cycle,b.idle,
        [...s.zones],[...cues],[...bursts],[...hits]]);
    }
  }
  return events;
}

describe('installed guardian arena patterns',()=>{
  it('covers the seven guardians outside the Ogre controller',()=>{
    expect(Object.keys(cases).sort()).toEqual(['ArchMage','BlackKnight','DragonBoss','GhostBoss','GolemBoss','KingBoss','SpiderQueen']);
  });
  for(const [kind,c] of Object.entries(cases)){
    it(kind+' matches Pygame warning, chain, impact and recovery frames',()=>{
      const s=new Special(kind);
      expect([s.label,s.shape,s.tell,s.width,s.color]).toEqual(c.profile);
      expect(c.runs.map(r=>r.fracture)).toEqual([0,5]);
      for(const run of c.runs)expect(replay(kind,run),'rank '+run.fracture).toEqual(run.events);
    });
    it(kind+' leaves a 64 px escape route on both sides and cycles',()=>{
      const s=new Special(kind),w=s.width;
      for(const width of [284,296,375,640,928])for(const x of [-10,48,100,width/2,width-45,width+10]){
        for(const phase of [2,3])for(const cycle of [0,1])for(const chain of [0,1]){
          Object.assign(s,{phase,chain,cycle});
          const zones=s.zonePositions([0,width],x,width/2).sort((a,b)=>a-b);
          if(width<296)expect(zones).toEqual([]);
          expect(zones.length*2*w).toBeLessThanOrEqual(.62*(width-96));
          if(!zones.length)continue;
          const gaps=[zones[0]-w-48,width-48-(zones.at(-1)!+w)];
          for(let i=1;i<zones.length;i++){
            expect(zones[i]-zones[i-1]).toBeGreaterThan(2*w+8);
            gaps.push(zones[i]-w-(zones[i-1]+w));
          }
          expect(Math.max(...gaps)).toBeGreaterThanOrEqual(64);
        }
      }
    });
  }
});
