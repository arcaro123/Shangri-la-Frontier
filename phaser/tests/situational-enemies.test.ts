import {readFileSync} from 'node:fs';
import {describe,expect,it} from 'vitest';
import type {Fixture} from '../src/core/types';
import {Enemy} from '../src/enemies/enemy';
import {attackTell} from '../src/enemies/tells';
import {Arena} from '../src/world/arena';

const base=JSON.parse(readFileSync('public/fixture/fixture.json','utf8')) as Fixture;
const dt=1/60,W=46,FLOOR=13;
function stage(name:string,stage=5,features:Record<string,string>={},polish=true){
  const grid=Array.from({length:20},(_,y)=>Array.from({length:W},(_,x)=>features[x+','+y]??(y>=FLOOR||x===0||x===W-1?'#':'.')).join(''));
  const a=new Arena({...base,actors:[],exploring:false,grid,enemyTactics:stage});
  a.enemyPolish=polish;
  const source=base.roster![name].sizes.mitja;
  const y=FLOOR*a.tiles.size;
  const spec={...source,id:'normal-'+name,x:280,y:y-source.h,home:[280+source.w/2,y-source.h/2] as [number,number],
    ground:true,boss:false,face:1,flying:false,cool:0};
  const e=new Enemy(spec,a.f.seed),p=a.p;
  a.enemies.push(e);
  const target=(dx:number,dy=0)=>{p.x=e.cx+dx-p.w/2;p.y=y-p.h+dy;p.ground=dy===0;p.vx=p.vy=0};
  target(70);
  const step=(N=1,canStart=true)=>{for(let i=0;i<N;i++)e.step(dt,p,a.f,a.tiles,()=>{},canStart,{remaining:0},a)};
  return {a,e,p,target,step};
}
describe('Situational normal enemy attack selection',()=>{
  it('uses the ordinary Ogre swing at close range and a leap only across a viable lane',()=>{
    const near=stage('Ogre');near.target(62);near.step();
    expect(near.e.ogreAttack).toBe('swing');
    expect(attackTell(near.e)).toMatchObject({kind:'strike',phase:'prepare'});

    const far=stage('Ogre');far.target(170);far.step();
    expect(far.e.ogreAttack).toBe('jump');
    expect(attackTell(far.e)).toMatchObject({kind:'slam',phase:'prepare',face:1});
    far.target(-90);far.step(46);
    expect(far.e.state).toBe('leap');
    expect(far.e.vx).toBeGreaterThan(0); // No snap behind its advertised landing.
    expect(far.e.face).toBe(1);
    far.step(38);
    expect(['land_attack','recover']).toContain(far.e.state);
    expect(far.e.ground).toBe(true);
    expect(far.e.ogreJumpCooldown).toBeGreaterThan(2);
  });
  it('keeps the first-biome or benchmark Ogre behaviour under low ceilings',()=>{
    const roof:Record<string,string>={};
    for(let i=8;i<17;i++)roof[i+',8']='#';
    const current=stage('Ogre',6,roof),first=stage('Ogre',0,roof),benchmark=stage('Ogre',6,roof,false);
    for(const trial of [current,first,benchmark]){trial.target(170);trial.step()}
    expect(current.e.state).toBe('idle');
    expect(first.e.state).toBe('windup');
    expect(benchmark.e.state).toBe('windup');
  });
  it('makes the Minotaur approach or wait when a charge cannot reach, but still stuns against a wall beyond the player',()=>{
    const hole:Record<string,string>={};
    for(let y=FLOOR;y<20;y++)for(const x of [12,13])hole[x+','+y]='.';
    const danger=stage('Minotaur',6,hole);danger.target(240);danger.step();
    expect(danger.e.state).toBe('idle');
    expect(danger.e.vx).toBeGreaterThan(0);
    const benchmark=stage('Minotaur',6,hole,false);benchmark.target(240);benchmark.step();
    expect(benchmark.e.state).toBe('windup');

    const wall:Record<string,string>={};for(let y=8;y<FLOOR;y++)wall['16,'+y]='#';
    const clear=stage('Minotaur',5,wall);clear.target(125);clear.step();
    expect(attackTell(clear.e)).toMatchObject({kind:'charge',phase:'prepare'});
    clear.step(82);
    expect(clear.e.state).toBe('dizzy');
    expect(clear.e.vulnerability).toBe(2);
  });
  it('keeps Golem waves off ceilings and respects encounter attack slots',()=>{
    const normal=stage('Golem');normal.target(70,-68);normal.step();
    expect(normal.e.state).toBe('idle');
    normal.target(70);normal.step(1,false);
    expect(normal.e.state).toBe('idle');
    normal.step();
    expect(attackTell(normal.e)).toMatchObject({kind:'slam',phase:'prepare'});
    normal.step(55);
    expect(normal.a.shots.filter(s=>s.active&&s.kind==='wave')).toHaveLength(2);
  });
  it('lets ranged enemies fight from sensible range without erasing their tells',()=>{
    const shot=stage('Archer');shot.target(126);shot.step();
    expect(attackTell(shot.e)).toMatchObject({kind:'shot',phase:'prepare'});
    const back=stage('Archer');back.e.cool=1;back.target(126);back.step();
    expect(back.e.vx).toBeLessThan(0);

    const ranged=stage('Mage');ranged.target(105);ranged.step();
    expect(attackTell(ranged.e)).toMatchObject({kind:'spell',phase:'prepare'});
    const danger=stage('Mage');danger.target(105);danger.p.vx=-225;danger.step();
    expect(danger.e.state).toBe('fade');
    danger.step(44);
    const x=danger.e.cx;
    expect(x).not.toBe(ranged.e.cx);
    expect(Math.abs(x-danger.p.cx)).toBeGreaterThanOrEqual(145);
    const same=stage('Mage');same.target(105);same.p.vx=-225;same.step(45);
    expect(same.e.cx).toBe(x);
  });
  it('holds jumper contact behind its own tell and avoids a blocked landing',()=>{
    const clear=stage('Slime');clear.target(68);clear.step();
    expect(attackTell(clear.e)).toMatchObject({kind:'leap',phase:'prepare'});
    const holes:Record<string,string>={};
    for(let y=FLOOR;y<20;y++)for(const x of [10,11,12])holes[x+','+y]='.';
    const gap=stage('Slime',5,holes);gap.target(62);gap.step();
    expect(gap.e.state).toBe('idle');
    const spider=stage('Spider');spider.target(70);spider.step();
    expect(attackTell(spider.e)).toMatchObject({kind:'leap',phase:'prepare'});
    spider.step(20);expect(spider.e.vx).toBeGreaterThan(0);
    expect(spider.e.vx).toBeLessThan(290);
  });
});
