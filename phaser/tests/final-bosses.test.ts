import {readFileSync} from 'node:fs';
import {describe,expect,it} from 'vitest';
import type {Fixture} from '../src/core/types';
import {Arena} from '../src/world/arena';
import {bossPace} from '../src/bosses/progression';
import {bossReleaseWorld,bossContactY} from '../src/animations/boss-rig';
import type {Director} from '../src/bosses/director';

const f=JSON.parse(readFileSync('phaser-audit/fixture.json','utf8')) as Fixture;
const dragon='DragonBoss',king='KingBoss';
function setup(kind:typeof dragon|typeof king,phase:number){
  const spec=f.bosses![kind];
  const a=new Arena({...f,guardianId:kind,actors:[{
    ...spec,hp:spec.maxHp*[1,.5,.2][phase-1],initialTime:0,x:320-spec.w/2,y:f.floor-spec.h
  }]});
  const b=a.director!;
  b.visualPhase=phase;
  return b;
}
function advance(b:Director,ticks:number){
  for(let t=0;t<ticks;t++){
    b.e.time+=1/60;
    b.tickScript(1/60);
  }
}

// Observations from the installed Boss.ai at 60 Hz. Hold both actors still,
// feed on_ground at tick 90, and record each new projectile, hazard and sound.
type Event=[tick:number,shots:number,hazards:number,cue:string];
type Trace=[typeof dragon|typeof king,string,number,number,number,Event[]];
const traces:Trace[]=[
  [dragon,'combo',1,.58,132,[[36,0,1,'heavy'],[95,0,1,'heavy']]],
  [dragon,'combo',3,.58,191,[[36,0,1,'heavy'],[95,0,1,'heavy'],[154,0,1,'heavy']]],
  [dragon,'leap',1,.58,124,[[90,2,0,'explode']]],
  [dragon,'breath',1,.9,127,[[55,2,0,'magic_fire'],[65,2,0,''],[75,2,0,'']]],
  [dragon,'breath',3,.9,137,[[55,2,0,'magic_fire'],[65,2,0,''],[75,2,0,''],[85,2,0,'']]],
  [dragon,'crystal_rain',2,.7,142,[[43,0,1,''],[60,0,1,''],[77,0,1,'']]],
  [king,'aimed',1,.62,151,[[39,3,0,'shoot'],[70,3,0,'shoot'],[101,3,0,'shoot']]],
  [king,'dive',1,.8,126,[[81,0,0,'dash'],[90,2,0,'explode']]],
  [king,'orbs',2,.62,126,[[39,14,0,'shoot'],[73,14,0,'shoot']]],
  [king,'orbs',3,.62,160,[[39,16,0,'shoot'],[73,16,0,'shoot'],[107,16,0,'shoot']]],
  [king,'spikes',2,.62,261,[[39,0,1,'bomb'],[67,0,1,'bomb'],[95,0,1,'bomb'],
    [123,0,1,'bomb'],[151,0,1,'bomb'],[179,0,1,'bomb']]],
  [king,'crown',3,1,277,[[61,0,4,'trap_warning'],[139,0,4,'trap_warning']]]
];
describe('Final guardian scripts',()=>{
  for(const [kind,key,phase,tell,end,events] of traces)it(kind+' '+key+' phase '+phase,()=>{
    const b=setup(kind,phase),a=b.a,observed:Event[]=[];
    b.begin(key);
    for(let tick=1;tick<=end;tick++){
      b.e.ground=tick>=90;
      advance(b,1);
      if(tick===1)expect(b.tele).toBe(tell);
      const active=a.shots.filter(s=>s.active);
      if(active.length||a.hazards.length||a.cues.length){
        observed.push([tick,active.length,a.hazards.length,a.cues.join(',')]);
        for(const shot of active)shot.active=false;
        a.hazards.length=a.cues.length=0;
      }
      if(!b.script){expect(tick).toBe(end);break}
    }
    expect(observed).toEqual(events);
    expect(b.script).toBeNull();
    expect(b.auto).toBe(true);
    expect(b.idle).toBeGreaterThanOrEqual(.85);
  });

  it('alternates air and ground and preserves the installed third-phase pool',()=>{
    const b=setup(dragon,1);
    expect(b.kit.options(b)).toEqual(['leap']);
    b.begin('leap');
    expect(b.kit.options(b)).toEqual(['combo','breath']);
    b.begin('combo');
    b.e.hp=b.e.maxHp*.5;
    expect(b.kit.options(b)).toEqual(['leap','crystal_rain']);
    const k=setup(king,3);
    expect(k.kit.options(k)).toEqual(['crown','aimed','dive','orbs']);
  });

  it('approaches until the bite range and steers the King toward his hover point',()=>{
    const b=setup(dragon,3);
    b.a.p.x=20;
    b.kit.idle(b,.5);
    expect([b.e.face,b.e.vx]).toEqual([-1,-160]);
    b.a.p.x=140;
    b.kit.idle(b,.1);
    expect(b.e.vx).toBe(-116);
    const k=setup(king,1);
    k.kit.idle(k,.1);
    expect([k.e.face,k.e.vx,k.e.vy]).toEqual([-1,-52,-42]);
  });

  it('emits paired fire from the mouth, changing colour in phase three',()=>{
    for(const phase of [1,3]){
      const b=setup(dragon,phase);
      b.begin('breath');
      advance(b,55);
      const fire=b.a.shots.filter(s=>s.active);
      expect(fire.map(s=>s.vy)).toEqual([-.16*230,.16*230]);
      const [x,y]=bossReleaseWorld(b)!;
      expect(x).toBeLessThan(b.e.cx-65);
      expect(y).toBeLessThan(b.e.cy-5);
      for(const s of fire)expect(s).toMatchObject({
        x,y,vx:-360,dmg:2.2,hostile:true,w:24,h:24,life:1.8,kind:'bullet',
        color:phase===1?[247,145,73]:[133,211,255]
      });
      expect(b.castUntil-b.time).toBeCloseTo(.38);
    }
  });

  it('tracks a bite with the body and locks each rain column separately',()=>{
    const b=setup(dragon,2);
    b.begin('combo');
    advance(b,36);
    expect(b.e.vx).toBe(-430);
    b.e.x-=15;
    expect(b.a.hazards[0].box()).toEqual({x:105,y:210,w:200,h:72});
    const r=setup(dragon,3);
    r.begin('crystal_rain');
    r.a.p.x=0;advance(r,43);
    r.a.p.x=300;advance(r,17);
    r.a.p.x=600;advance(r,17);
    expect(r.a.hazards.map(h=>h.box().x+26)).toEqual([40,312,600]);
    expect(r.a.hazards[0]).toMatchObject({delay:.8,life:.25,dmg:2.2,color:[128,210,255]});
  });

  it('tracks during ascent, commits at dash, and releases waves on contact',()=>{
    const b=setup(king,1);
    b.begin('dive');
    advance(b,1);
    expect([b.e.vx,b.e.vy]).toEqual([-400,-400]);
    b.a.p.x=520;
    advance(b,4);
    expect(b.e.vx).toBe(400);
    advance(b,60);
    expect([b.e.vx,b.e.vy]).toEqual([0,0]);
    advance(b,16);
    expect(Math.hypot(b.e.vx,b.e.vy)).toBeCloseTo(650);
    b.e.hitWall=1;
    advance(b,1);
    expect(b.a.shots.filter(s=>s.active).map(s=>[s.kind,s.x,s.vx,s.life])).toEqual([
      ['wave',290,-360,1.8],['wave',350,360,1.8]
    ]);
    expect(b.landUntil-b.time).toBeCloseTo(.4);
  });

  it('extends the final tracking step at 20 Hz like boss_identity.readable',()=>{
    const b=setup(king,1);
    b.begin('dive');
    for(let i=1;i<=35;i++){
      b.e.time+=.05;
      b.tickScript(.05);
      if(i===16)expect(b.tele).toBe(.62);
      if(i<35)expect(b.a.cues).toHaveLength(0);
    }
    expect(b.a.cues).toEqual(['dash']);
  });

  it('leaves the nearest crown lane and both neighbours clear on each wave',()=>{
    const b=setup(king,3),a=b.a;
    b.begin('crown');
    a.p.x=308;
    advance(b,61);
    a.p.x=0;
    advance(b,78);
    const lanes=a.hazards.map(h=>Math.floor((h.box().x+23)*7/640));
    expect(lanes).toEqual([0,1,5,6,2,3,4,5,6]);
    expect(a.hazards[0]).toMatchObject({delay:.95,life:.28,dmg:2,color:[130,213,255]});
  });
  it.each(['aimed','orbs'])('starts the King’s %s at the casting hand, in both directions',action=>{
    for(const dir of [-1,1]){
      const b=setup(king,action==='aimed'?1:2);
      b.e.y-=140;b.e.face=dir;b.a.p.x=b.e.cx+dir*230;
      b.begin(action);advance(b,39);
      const [x,y]=bossReleaseWorld(b)!;
      expect((x-b.e.cx)*dir).toBeGreaterThan(54);
      expect(Math.abs(y-b.e.cy)).toBeLessThan(35);
      const shots=b.a.shots.filter(s=>s.active);
      expect(shots.length).toBeGreaterThan(1);
      expect(shots.every(s=>s.originX===x&&s.originY===y)).toBe(true);
    }
  });

  it('a campaign dive that clips a wall only marks its landing strike on actual floor contact',()=>{
    const b=setup(king,1);
    Object.assign(b,{pace:bossPace(5)});
    b.begin('dive');
    b.e.ground=false;
    for(let i=0;i<120&&b.motion?.kind!=='plunge';i++)advance(b,1);
    expect(b.motion?.kind).toBe('plunge');
    b.e.hitWall=1;b.e.vx=100;
    advance(b,1);
    expect(b.e.vx).toBe(0);
    expect(b.a.shots.filter(s=>s.active)).toHaveLength(0);
    b.e.ground=true;
    advance(b,1);
    expect(b.motion?.kind).toBe('impact');
    expect(b.a.shots.filter(s=>s.active)).toHaveLength(0);
    expect(b.a.hazards).toHaveLength(1);
    expect(b.a.hazards[0]).toMatchObject({visual:'edict',delay:.35});
  });

  it('keeps animated feet above the floor, whether grounded or still descending',()=>{
    expect(bossContactY(303,320,63,true)+63).toBe(320);
    expect(bossContactY(303,320,74,false)+74).toBe(320);
    expect(bossContactY(135,320,92,false)).toBe(135);
  });

});
