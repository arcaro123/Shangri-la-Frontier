import {readFileSync} from 'node:fs';
import {describe,expect,it} from 'vitest';
import type {Fixture} from '../src/core/types';
import {Enemy} from '../src/enemies/enemy';
import {attackTell} from '../src/enemies/tells';
import {defenderAI} from '../src/enemies/defenders';
import {jumperAI} from '../src/enemies/jumpers';
import {Arena} from '../src/world/arena';

const fixture=JSON.parse(readFileSync('public/fixture/fixture.json','utf8')) as Fixture;
const dt=1/60;
const actor=(kind:string)=>new Enemy({...fixture.roster![kind].sizes.mitja,ground:true,cool:0});
function arena(e:Enemy){
  const a=new Arena(fixture);
  a.enemyPolish=true;
  a.enemies.splice(0,a.enemies.length,e);
  a.tiles.clear=()=>true;
  a.p.y=e.cy-a.p.h/2;
  return a;
}

describe('Distinct live attack tells',()=>{
  it('communicates preparation, strike and punishable recovery without mutating state',()=>{
    for(const [id,kind] of [['Skeleton','strike'],['Flyer','dive'],['Slime','leap'],['Golem','slam'],['Minotaur','charge'],['Archer','shot'],['Mage','spell']]){
      const e=actor(id);
      e.enter('windup',.60);
      e.timer=.30;
      const before={...e};
      expect(attackTell(e)).toMatchObject({kind,phase:'prepare',progress:.5});
      expect(e).toEqual(before);
      e.enter('recover',.50);
      expect(attackTell(e)).toMatchObject({kind,phase:'recover',progress:0});
      e.enter('dead',.80);
      expect(attackTell(e)).toBeNull();
    }
  });
  it('matches distinct motion and ignores non-attacking slime children',()=>{
    const s=actor('Slime');
    s.ground=false;s.enter('air',0);
    expect(attackTell(s)).toBeNull();
    s.jumpingAttack=true;
    expect(attackTell(s)).toMatchObject({phase:'active',kind:'leap'});
    const bat=actor('Flyer');
    bat.enter('attack',.6);
    expect(attackTell(bat)).toMatchObject({phase:'active',kind:'dive'});
    const m=actor('Mage');
    m.enter('n3_channel',.95);
    expect(attackTell(m)).toMatchObject({phase:'prepare',kind:'heal'});
  });
  it('locks aim before release and keeps an archer on the signalled side',()=>{
    const e=actor('Archer');
    const a=arena(e);
    e.enter('windup',.18);
    a.p.x=e.cx+150-a.p.w/2;
    e.step(dt,a.p,a.f,a.tiles,()=>{},true,{remaining:1},a);
    const aim=attackTell(e)!;
    expect(aim.aimX).toBe(a.p.cx);
    expect(e.aimLocked).toBe(true);
    a.p.x=e.cx-155-a.p.w/2;
    let fired=0;
    for(let i=0;i<20;i++)e.step(dt,a.p,a.f,a.tiles,who=>{fired++;expect(who.tx).toBe(aim.aimX);expect(who.face).toBe(1)},true,{remaining:1},a);
    expect(fired).toBe(1);
  });
  it('keeps the mage volley on the side indicated by the locked tell',()=>{
    const e=actor('Mage');
    const a=arena(e);
    e.enter('windup',.22);
    a.p.x=e.cx+135-a.p.w/2;
    defenderAI(e,a,dt,true);
    expect(attackTell(e)?.aimX).toBe(a.p.cx);
    a.p.x=e.cx-135-a.p.w/2;
    for(let i=0;i<20&&e.state==='windup';i++)defenderAI(e,a,dt,true);
    expect(a.shots.filter(s=>s.active&&s.hostile).map(s=>s.vx>0)).toEqual([true,true,true]);
  });
  it('warns before a hanging spider drops and cancels if the player leaves',()=>{
    const e=actor('Spider'),a=arena(e);
    e.anchorY=e.y-18;e.enter('hang',0);e.flying=true;
    a.p.x=e.cx-a.p.w/2;a.p.y=e.y+e.h+25;
    jumperAI(e,a,dt,true);
    expect(attackTell(e)).toMatchObject({phase:'prepare',kind:'drop'});
    for(let i=0;i<8;i++)jumperAI(e,a,dt,true);
    expect(e.state).toBe('hang');
    a.p.x+=250;jumperAI(e,a,dt,true);
    expect(attackTell(e)).toBeNull();
    a.p.x-=250;
    for(let i=0;i<20&&e.state==='hang';i++)jumperAI(e,a,dt,true);
    expect(e.state).toBe('drop');
  });
  it('makes the spider land visibly before resuming pursuit',()=>{
    const e=actor('Spider');
    const a=arena(e);
    e.enter('chase',0);
    e.time=e.recoverAt=2;e.cool=1.3;
    a.p.x=e.cx+110-a.p.w/2;
    a.tiles.safeStep=()=>true;
    jumperAI(e,a,dt,true);
    expect(e.vx).toBe(0);
    expect(attackTell(e)).toMatchObject({phase:'recover',kind:'leap'});
    e.time+=.21;
    jumperAI(e,a,dt,true);
    expect(e.vx).toBeGreaterThan(0);
  });
});
