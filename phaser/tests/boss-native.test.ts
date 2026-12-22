import {readFileSync} from 'node:fs';
import {describe,expect,it,vi} from 'vitest';
import {challenge} from '../src/bosses/challenge';
import type {Fixture} from '../src/core/types';
import {Arena} from '../src/world/arena';

type Trial={
  kind:string;action:string;phase:number;hp:number;random:number[];
  rows:{tick:number;script:boolean}[];
};
const f=JSON.parse(readFileSync('phaser-audit/fixture.json','utf8')) as Fixture;
const traces=JSON.parse(readFileSync('phaser-audit/boss-openings.json','utf8')) as Trial[];
// CapitaBoss runs through OgreController and has its own differential suite.
const trials=traces.filter(t=>t.kind!=='CapitaBoss');

// V8 and Python can differ by a few ulps for identical trigonometric inputs.
function reference(row:Trial['rows'][number]){
  return JSON.parse(JSON.stringify(row),(_,v)=>typeof v==='number'?expect.closeTo(v,8):v);
}

describe('Installed guardian scripts against native Boss.update',()=>{
  it('covers every attack in the seven new kits at all three HP levels',()=>{
    const kinds=Object.keys(f.bosses!).filter(k=>k!=='CapitaBoss');
    expect(kinds).toHaveLength(7);
    expect(trials).toHaveLength(75);
    for(const kind of kinds){
      const {kit}=new Arena(challenge(f,kind,1)).director!;
      for(const phase of [1,2,3]){
        const actions=trials.filter(t=>t.kind===kind&&t.phase===phase).map(t=>t.action);
        expect(actions.sort()).toEqual(Object.keys(kit.actions).sort());
      }
    }
  });

  for(const test of trials)it(test.kind+' '+test.action+' phase '+test.phase,()=>{
    const a=new Arena(challenge(f,test.kind,test.phase)),b=a.director!,e=b.e;
    // Isolate each action from selection and from a major phase transition.
    // Native targets stay still. Only the guardian moves, at 60 Hz.
    e.hp=test.hp;
    b.visualPhase=test.phase;
    expect(b.phase()).toBe(test.phase);
    let draw=0;
    b.random=()=>{
      if(draw>=test.random.length)throw Error('Unexpected random draw');
      return test.random[draw++];
    };
    const summons=vi.spyOn(a,'summon');
    b.begin(test.action);
    const next=vi.spyOn(b.script!,'next');
    let tick=0;
    for(const row of test.rows){
      const at='tick '+row.tick;
      while(tick<row.tick){
        tick++;
        b.step(1/60);
        if(tick!==row.tick&&next.mock.calls.length)throw Error('Early script advance at tick '+tick);
      }
      expect(next,at).toHaveBeenCalledTimes(1);
      next.mockClear();
      // Sample newly created effects before projectile movement and damage.
      // Melee hitboxes are evaluated after the attacker's movement.
      const shots=a.shots.filter(s=>s.active).map(s=>{
        expect(s.hostile,at).toBe(true);
        s.active=false;
        const {x,y,vx,vy,w,h,dmg,grav,life,kind,color}=s;
        return {x,y,vx,vy,w,h,dmg,grav,life,kind,color};
      });
      const hazards=a.hazards.splice(0).map(h=>{
        const {x,y,w,h:height}=h.box();
        return {box:[x,y,w,height],life:h.life,dmg:h.dmg,delay:h.delay??0,color:h.color};
      });
      const actual={
        tick,wait:b.wait,condition:!!b.condition,script:!!b.script,tele:b.tele,swing:b.swing,
        alpha:b.alpha,auto:b.auto,state:e.state,face:e.face,ground:e.ground,
        x:e.x,y:e.y,vx:e.vx,vy:e.vy,armor:e.armor,vulnerability:e.vulnerability,idle:b.idle,
        shots,hazards,cues:a.cues.splice(0),
        summons:summons.mock.calls.map(([kind,x,bottom,size])=>({kind,x,bottom,size}))
      };
      summons.mockClear();
      expect(actual,at).toEqual(reference(row));
    }
    expect(b.script).toBeNull();
    expect(draw).toBe(test.random.length);
  });
});
