import {readFileSync} from 'node:fs';
import {describe,expect,it} from 'vitest';
import {withClass,fromQuery} from '../src/classes/loadout';
import {activeContact,strikeBox} from '../src/combat/attack';
import type {Shot} from '../src/combat/projectiles';
import type {Action,Fixture} from '../src/core/types';
import {Arena} from '../src/world/arena';

type Launch=Pick<Shot,'x'|'y'|'vx'|'vy'|'w'|'h'|'life'|'dmg'|'kb'|'pierce'|'kind'|'explode'>;
type Trial={
  classId:string;wid:string;combo:number;face:number;ticks:number;boxes:number[][];
  cues:[number,string][];guards:number[];shots:[number,Launch][];damage:number;ammo:number|null;x:number;
};
type SkillTrial={
  classId:string;slot:0|1;id:string;cues:string[];cooldowns:number[];hp:number;shield:number;
  shieldT:number;blind:number;slow:number;bombs:object[];traps:object[];
};
const fixture:Fixture=JSON.parse(readFileSync('phaser-audit/fixture.json','utf8'));
const trials:{attacks:Trial[];skills:SkillTrial[]}=JSON.parse(readFileSync('phaser-audit/combat-traces.json','utf8'));
const dt=1/60;

function setup(id:string,face=1){
  const arena=new Arena(withClass(fixture,id));
  const p=arena.p;
  p.face=face;
  const target=arena.enemies.find(e=>e.spec.sheet==='archer')!;
  target.x=p.cx+face*48-target.w/2;
  target.y=p.y+p.h-target.h;
  target.face=face;
  target.hp=target.maxHp=1000;
  arena.enemies.splice(0,arena.enemies.length,target);
  return {arena,p,target};
}

function checkAttack(ref:Trial){
  const {arena,p,target}=setup(ref.classId,ref.face);
  p.kit=[ref.wid,ref.wid==='espasa'?'llanca':'espasa'];
  if(ref.combo){p.combo=ref.combo-1;p.comboT=1;p.lastSlot=0}
  const boxes:number[][]=[],cues:[number,string][]=[],guards:number[]=[];
  let tick=0,launchTick=0;
  // Match combat_traces.py: the target stands still and shots haven't travelled yet.
  for(tick=1;tick<=240;tick++){
    const input=new Set<Action>(tick===1?['attack']:[]);
    p.step(dt,{held:input,pressed:input},arena.tiles,(attack,previous)=>{
      if(activeContact(attack,previous)){
        const b=strikeBox(p,attack);
        boxes.push([tick,b.x,b.y,b.w,b.h]);
      }
      arena.attack(attack,previous);
    });
    if(p.invuln>0)guards.push(tick);
    for(const cue of arena.cues.splice(0))cues.push([tick,cue]);
    if(arena.shotsFired&&!launchTick)launchTick=tick;
    if(!p.attack)break;
  }
  expect(tick).toBe(ref.ticks);
  expect(cues).toEqual(ref.cues);
  expect(guards).toEqual(ref.guards);
  expect(p.x).toBeCloseTo(ref.x,7);
  expect(target.maxHp-target.hp).toBeCloseTo(ref.damage,7);
  if(ref.ammo===null)expect(p.ammo[ref.wid]).toBeUndefined();
  else expect(p.ammo[ref.wid]).toBeCloseTo(ref.ammo,7);
  expect(boxes.length).toBe(ref.boxes.length);
  boxes.forEach((box,i)=>box.forEach((v,j)=>expect(v).toBeCloseTo(ref.boxes[i][j],7)));
  expect(arena.shotsFired).toBe(ref.shots.length);
  ref.shots.forEach(([release,expected],index)=>{
    expect(launchTick).toBe(release);
    const actual=arena.shots[index];
    for(const key of Object.keys(expected) as (keyof Launch)[]){
      // The reference and browser have independent random number streams.
      if(ref.wid==='daga_llancadissa'&&(key==='y'||key==='vy')){
        const value=key==='y'?Math.abs(actual.y-(p.cy-6)):Math.abs(actual.vy);
        expect(value).toBeLessThanOrEqual(key==='y'?3:40);
      }else if(typeof expected[key]==='number')expect(actual[key]).toBeCloseTo(expected[key] as number,7);
      else expect(actual[key]).toBe(expected[key]);
    }
  });
}

describe('Native combat across starting classes',()=>{
  it('covers both directions and every combo stage on every weapon',()=>{
    const expected=Object.keys(fixture.classes!).flatMap(id=>Object.values(fixture.weapons).flatMap(w=>
      Array.from({length:w.combo},(_,i)=>[-1,1].map(face=>[id,w.id,i,face])).flat()));
    expect(expected).toHaveLength(420);
    expect(trials.attacks.map(t=>[t.classId,t.wid,t.combo,t.face])).toEqual(expected);
  });
  for(const id of Object.keys(fixture.classes!)){
    it(id+' matches native combat timings, boxes, damage, launches, sounds and ammunition',()=>{
      for(const row of trials.attacks.filter(t=>t.classId===id)){
        try{checkAttack(row)}catch(e){throw Error([row.wid,row.combo,row.face,e].join(' '),{cause:e})}
      }
    });
  }
  it('matches both skill slots for all seven classes, including a cooldown retry',()=>{
    expect(trials.skills).toHaveLength(14);
    for(const ref of trials.skills){
      const {arena,p,target}=setup(ref.classId);
      p.hp=p.maxHp/2;
      expect(arena.f.classInfo.skills?.[ref.slot]).toBe(ref.id);
      for(const tap of [true,false,true]){
        const actions=new Set<Action>(tap?[ref.slot===0?'skill1':'skill2']:[]);
        const input={held:actions,pressed:actions};
        p.step(dt,input,arena.tiles,()=>{},()=>arena.skills.input(input,dt));
      }
      expect(arena.cues).toEqual(ref.cues);
      expect(arena.skills.cooldowns).toEqual(ref.cooldowns);
      expect([p.hp,p.shield,p.shieldT,target.blind,target.slow]).toEqual([ref.hp,ref.shield,ref.shieldT,ref.blind,ref.slow]);
      expect(arena.skills.bombs.map(({dmg,skill,vx,vy,x,y})=>({dmg,skill,vx,vy,x,y}))).toEqual(ref.bombs);
      expect(arena.skills.traps.map(({dmg,x,y,uses,life})=>({dmg,x,y,uses,life}))).toEqual(ref.traps);
    }
  });
  it('keeps URL overrides isolated from the benchmark and rejects invalid equipment',()=>{
    const select=(query:string)=>fromQuery(fixture,new URLSearchParams(query));
    expect(select('bench=1&classe=mag&j=escut&k=arc')).toBe(fixture);
    expect(select('classe=constructor')).toBe(fixture);
    expect(select('classe=mag&j=toString&k=arc').kit).toEqual(['bacul_foc','daga']);
    expect(select('classe=tanc&j=escut&k=arc').kit).toEqual(['escut','arc']);
    expect(fixture.kit).toEqual(['espasa','arc']);
  });
});
