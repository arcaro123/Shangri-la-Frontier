import {readFileSync} from 'node:fs';
import {describe,expect,it} from 'vitest';
import type {Fixture} from '../src/core/types';
import type {Director} from '../src/bosses/director';
import {Arena} from '../src/world/arena';
import {Enemy} from '../src/enemies/enemy';

const f=JSON.parse(readFileSync('phaser-audit/fixture.json','utf8')) as Fixture;
const dt=1/60;
function fight(kind:string){
  return new Arena({...f,actors:[f.bosses![kind]],guardianId:kind}).director!;
}
function ticks(b:Director,n:number){
  for(let i=0;i<n;i++){b.e.time+=dt;b.tickScript(dt)}
}

describe('Ground guardians',()=>{
  it('approaches only outside melee range and lets the queen jump at a wall',()=>{
    const profiles=[['GolemBoss',130,55],['SpiderQueen',90,130],['BlackKnight',100,90]] as const;
    for(const [kind,distance,speed] of profiles){
      const b=fight(kind),{a,e}=b;
      a.p.x=e.cx-distance-1-a.p.w/2;
      ticks(b,1);
      expect(e.vx).toBe(-speed);
      a.p.x=e.cx+distance-a.p.w/2;
      e.hitWall=1;
      ticks(b,1);
      expect(e.face).toBe(1);
      expect(e.vx).toBe(0);
      expect(e.vy).toBe(kind==='SpiderQueen'?-420:0);
    }
  });

  // Captured from installed Boss.ai at half health. In this script-only
  // comparison, a leap lands at tick 90 (zero-based) for both guardians.
  const cases=[
    ['GolemBoss','slam',.9,[54],139,.9],
    ['GolemBoss','throw',.6,[36,67,98],155,.9],
    ['GolemBoss','punch',.65,[39],94,.9],
    ['SpiderQueen','web',.5,[31,65],119,.65],
    ['SpiderQueen','pounce',.46,[90],122,.65],
    ['SpiderQueen','summon',.6,[36],91,.65],
    ['BlackKnight','combo',.5,[31,85,139],182,.75],
    ['BlackKnight','bash',.5,[31],94,.75],
    ['BlackKnight','leap',.5,[90],127,.75]
  ] as const;
  for(const [kind,key,tell,events,total,rest] of cases)it(kind+' '+key+' timing',()=>{
    const b=fight(kind),a=b.a;
    b.e.hp=b.e.maxHp/2;
    b.begin(key);
    const emissions:number[]=[];
    let tick=0;
    while(b.script&&tick<240){
      if(tick===90)b.e.ground=true;
      const cues=a.cues.length,shots=a.shots.filter(s=>s.active).length;
      ticks(b,1);
      if(!tick)expect(b.tele).toBe(tell);
      if(a.cues.length>cues||a.shots.filter(s=>s.active).length>shots)emissions.push(tick);
      tick++;
    }
    expect(tick).toBe(total);
    expect(emissions).toEqual(events);
    expect(b.idle).toBe(rest);
    expect(b.e.vx).toBe(0);
  });

  it('anchors the three delayed stone columns at impact while waves travel outwards',()=>{
    const b=fight('GolemBoss'),{a,e}=b;
    b.begin('slam');ticks(b,55);
    const center=a.p.cx;
    a.p.x+=80;
    expect(a.hazards.map(h=>h.box())).toEqual([0,-110,110].map(dx=>({
      x:center+dx-26,y:b.floor-320,w:52,h:320
    })));
    for(const h of a.hazards)expect(h).toMatchObject({delay:.9,life:.25,dmg:e.spec.dmg});
    for(const [i,d] of [-1,1].entries())expect(a.shots[i]).toMatchObject({
      kind:'wave',vx:d*320,x:e.cx+d*e.w*.45,y:e.y+e.h-14,w:38,h:26,life:1.8
    });
  });

  it('aims each boulder using a fresh player position and a longer flight',()=>{
    const b=fight('GolemBoss'),{a}=b;
    b.begin('throw');
    for(let i=0;i<3;i++){
      a.p.x+=20;a.p.y-=10;
      ticks(b,i?31:37);
      const rock=a.shots[i],t=.95+i*.1;
      expect(rock).toMatchObject({kind:'bullet',grav:900,w:30,h:30,hostile:true});
      expect(rock.x+rock.vx*t).toBeCloseTo(a.p.cx);
      expect(rock.y+rock.vy*t+.5*rock.grav*t*t).toBeCloseTo(a.p.cy);
    }
  });

  it('re-aims the second fan of silk when the player crosses the queen',()=>{
    const b=fight('SpiderQueen'),{a,e}=b;
    b.begin('web');
    for(const [i,d] of [-1,1].entries()){
      a.p.x=e.cx+d*100-a.p.w/2;a.p.y=e.cy-a.p.h/2;
      ticks(b,i?34:32);
      for(let j=0;j<5;j++){
        const s=a.shots[5*i+j],angle=.2*(j-2);
        expect(s.vx).toBeCloseTo(d*300*Math.cos(angle));
        expect(s.vy).toBeCloseTo(d*300*Math.sin(angle));
        expect(s).toMatchObject({w:18,h:18,life:4,color:[225,225,242]});
      }
    }
  });

  it('checks living spiders before summoning a pair and respects the arena margin',()=>{
    const b=fight('SpiderQueen'),{a,e}=b;
    e.x=120-e.w/2;
    for(let i=0;i<4;i++)a.enemies.push(new Enemy(f.roster!.Spider.sizes.petit));
    b.begin('summon');ticks(b,91);
    expect(a.cues).not.toContain('boss');
    a.enemies[1].enter('dead',.8);
    b.begin('summon');ticks(b,36);
    a.step(dt,{held:new Set(),pressed:new Set()});
    const children=a.enemies.filter(child=>child.summoner===e);
    expect(children.map(child=>child.cx)).toEqual([3*f.tile,210]);
    for(const child of children){
      expect(child).toMatchObject({state:'chase',flying:false,spec:{sheet:'spider',size:'petit'}});
      expect(child.y+child.h).toBeCloseTo(b.floor);
    }
  });

  it('restores the knight’s guard between strikes and after launching the leap',()=>{
    const b=fight('BlackKnight');
    b.begin('combo');ticks(b,32);
    expect(b.block).toBe(false);
    ticks(b,13);
    expect(b.block).toBe(true);
    b.a.p.x=b.e.cx+100;
    ticks(b,10);
    expect(b.e.face).toBe(1);
    expect(b.block).toBe(false);
    const airborne=fight('BlackKnight');
    airborne.begin('leap');ticks(airborne,32);
    expect(airborne.e.ground).toBe(false);
    expect(airborne.e.vy).toBe(-760);
    expect(airborne.block).toBe(true);
  });

  it('guards only ordinary frontal damage and leaves openings during a bash',()=>{
    const b=fight('BlackKnight'),{a,e}=b;
    function hit(face:number,tags:string[]=[]){
      const before=e.hp;
      a.hit(e,10,face,0,tags);
      return before-e.hp;
    }
    expect(hit(-e.face)).toBeCloseTo(1);
    expect(hit(e.face)).toBeCloseTo(10);
    for(const tag of ['guard_break','magic','explosion'])expect(hit(-e.face,[tag])).toBeCloseTo(10);
    b.begin('bash');ticks(b,1);
    expect(hit(-e.face)).toBeCloseTo(10);
    ticks(b,31);
    expect(hit(-e.face)).toBeCloseTo(10);
    e.x-=23;
    expect(a.hazards[0].box()).toEqual({x:e.cx-64,y:e.y+e.h-80,w:64,h:76});
    ticks(b,31);
    expect(hit(-e.face)).toBeCloseTo(1);
  });
});
