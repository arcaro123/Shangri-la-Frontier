import {readFileSync} from 'node:fs';
import {describe,expect,it} from 'vitest';
import {DT} from '../src/core/clock';
import type {Action,Fixture,Input} from '../src/core/types';
import {Tiles} from '../src/physics/tiles';
import {Player} from '../src/player/player';

const fixture=JSON.parse(readFileSync('phaser-audit/fixture.json','utf8')) as Fixture;
const tiles=new Tiles(fixture.grid,fixture.tile);
const input=(held:Action[]=[],pressed:Action[]=held):Input=>({held:new Set(held),pressed:new Set(pressed)});
function create(id:string){
  const classInfo=fixture.classes![id];
  const cues:string[]=[];
  const p=new Player({...fixture,classInfo,kit:classInfo.weapons!},fixture.player,name=>cues.push(name));
  const step=(held:Action[]=[],pressed:Action[]=held)=>p.step(DT,input(held,pressed),tiles,()=>{});
  return {p,cues,step};
}

describe('Native class attributes',()=>{
  it.each([
    ['espadatxi',100,250,1],['tanc',150,220,1.5],['mag',70,250,1],
    ['curandero',90,250,1],['alquimista',85,250,1],['arquer',80,270,1],['assassi',75,287.5,.6],
  ] as const)('sets health, kit, movement and dodge recovery for %s',(id,hp,speed,cd)=>{
    const {p,step}=create(id);
    expect([p.maxHp,p.hp,p.shownHp]).toEqual([hp,hp,hp]);
    expect(p.kit).toEqual(fixture.classes![id].weapons);
    for(let i=0;i<6;i++)step(['right']);
    expect(p.vx).toBeCloseTo(speed);
    step(['dash']);
    expect(p.rollCd).toBeCloseTo(.55*cd);
  });

  it('keeps the original sword and bow kit override for the comparison script',()=>{
    const p=new Player(fixture,fixture.player);
    expect(p.kit).toEqual(['espasa','arc']);
    expect(p.kit).not.toBe(fixture.kit);
  });

  it('scales capacity including fractional charges and regenerates only equipped weapons',()=>{
    const {p,step}=create('arquer');
    expect(p.ammoMax('arc')).toBe(15);
    expect(p.ammoMax('ballesta')).toBe(7.5);
    expect(p.ammoMax('daga_llancadissa')).toBe(21);
    expect(p.ammoMax('espasa')).toBe(0);
    p.ammo.arc=14.9;
    p.ammo.ballesta=0;
    for(let i=0;i<20;i++)step();
    expect(p.ammo.arc).toBe(15);
    expect(p.ammo.ballesta).toBe(0);
    expect(p.ammo.daga_llancadissa).toBe(21);
  });

  it('regenerates staff charges at mage speed through the native empty-weapon delay',()=>{
    const {p,cues,step}=create('mag');
    p.ammo.bacul_foc=0;
    step(['attack']);
    expect(p.fizzle).toBe(.35);
    expect(p.attacks).toBe(0);
    expect(p.attackBuffer).toBe(0);
    for(let i=0;i<20;i++)step(['attack'],[]);
    expect(cues).toEqual(['ui_error']);
    expect(p.ammo.bacul_foc).toBeCloseTo(21*DT*1.45/5.5,10);
    p.ammo.bacul_foc=1;
    step(['attack'],[]);step(['attack'],[]);
    expect(p.attacks).toBe(1);
  });

  it('matches the native shield guard ticks for each class',()=>{
    type Trial={classId:string;wid:string;face:number;ticks:number;guards:number[]};
    const trials:Trial[]=JSON.parse(readFileSync('phaser-audit/combat-traces.json','utf8')).attacks;
    const cases=trials.filter(t=>t.wid==='escut'&&t.face===1);
    expect(cases).toHaveLength(7);
    for(const trial of cases){
      const {p,step}=create(trial.classId);
      p.kit[0]='escut';
      const guards:number[]=[];
      for(let tick=1;tick<=trial.ticks;tick++){
        step(tick===1?['attack']:[]);
        if(p.invuln>0)guards.push(tick);
      }
      expect(guards,trial.classId).toEqual(trial.guards);
      expect(p.attack).toBeNull();
    }
  });
});

describe('Damage, flasks and kill healing',()=>{
  it('reduces damage before spending a barrier and distinguishes absorbed and partial hits',()=>{
    const {p,cues}=create('tanc');
    p.shield=45;p.shieldT=8;
    expect(p.damage(4,p.cx)).toBe(true);
    expect([p.shield,p.hp,p.invuln,p.stun]).toEqual([9,150,.45,0]);
    expect(p.damage(2,p.cx)).toBe(false);
    p.invuln=0;
    expect(p.damage(2,p.cx)).toBe(true);
    expect([p.shield,p.hp,p.invuln,p.stun]).toEqual([0,141,.9,.16]);
    expect(cues).toEqual(['shield','shield']);
  });

  it('expires a timed barrier before applying a new strike',()=>{
    const {p,step}=create('tanc');
    p.shield=45;p.shieldT=2*DT;
    step();expect(p.shield).toBe(45);
    step();expect(p.shield).toBe(0);
    p.damage(1,p.cx);
    expect(p.hp).toBe(141);
  });

  it('requires an uninterrupted grounded hold, blocks weapon and jump input, and clamps to full HP',()=>{
    const {p,cues,step}=create('curandero');
    p.hp=10;
    expect([p.flasks,p.maxFlasks]).toEqual([3,3]);
    for(let i=0;i<35;i++)step(['heal','jump','attack','left']);
    expect([p.hp,p.flasks,p.attacks,p.jumps,p.vx,p.face]).toEqual([10,3,0,0,0,1]);
    step(['heal']);
    expect([p.hp,p.flasks,p.healT]).toEqual([64,2,0]);
    for(let i=0;i<80;i++)step(['heal']);
    expect([p.hp,p.flasks]).toEqual([90,1]);
    expect(cues).toEqual(['heal','heal']);
  });

  it('resets flask progress on release, roll and unabsorbed damage',()=>{
    const {p,step}=create('espadatxi');
    p.hp=10;
    step(['heal']);step();
    expect(p.healT).toBe(0);
    step(['heal']);step(['heal','dash']);
    expect(p.healT).toBe(0);
    for(let i=0;i<30;i++)step();
    for(let i=0;i<36;i++)step(['heal']);
    expect([p.hp,p.flasks]).toEqual([55,1]);
    step(['heal']);p.damage(1,p.cx);
    expect(p.healT).toBe(0);
    expect(p.flasks).toBe(1);
  });

  it('caps healer kill recovery and leaves other classes unchanged',()=>{
    const {p}=create('curandero');
    p.hp=85;
    expect([p.onKill(),p.onKill(),p.onKill(),p.hp]).toEqual([4,1,0,90]);
    const tank=create('tanc').p;tank.hp=50;
    expect(tank.onKill()).toBe(0);
  });
});

describe('Native skill and slam timing',()=>{
  it('releases skills after attack substeps but before moving and only ages timers next tick',()=>{
    const {p,step}=create('alquimista');
    const start=p.x,order:string[]=[];
    p.step(DT,input(['right','attack','skill1']),tiles,()=>order.push('attack'),()=>{
      expect(p.x).toBe(start);
      order.push('skill');
      p.throwT=.24;
    });
    expect(order).toEqual(['attack','attack','skill']);
    expect(p.x).toBeGreaterThan(start);
    expect(p.throwT).toBe(.24);
    step();expect(p.throwT).toBeCloseTo(.24-DT);
  });

  it('lands on a one-way platform despite held down and emits a single class-scaled impact',()=>{
    const {p}=create('tanc');
    const platform=new Tiles(['..........','..........','..........','..........','==========','..........','##########'],32);
    p.ground=false;p.y=24;p.vx=60;
    const impacts:number[][]=[];
    function tick(pressed:Action[]=[]){
      p.step(DT,input(['down','attack'],pressed),platform,()=>{},undefined,(...values)=>impacts.push(values));
    }
    tick(['attack']);
    expect([p.slam,p.vx,p.vy]).toEqual([true,0,fixture.maxFall]);
    for(let i=0;i<30&&!p.ground;i++)tick();
    expect(impacts).toEqual([[p.cx,123,66,18*.85]]);
    expect(p.slamRecovery).toBe(.16);
    for(let i=0;i<9;i++)tick();
    expect(p.attacks).toBe(0);
    tick();
    expect(p.attacks).toBe(1);
    expect(impacts).toHaveLength(1);
  });

  it('cancels an airborne slam on dodge without triggering a landing hit',()=>{
    const {p}=create('assassi');
    p.ground=false;p.y-=90;
    const impacts:number[][]=[];
    for(const actions of [['down','attack'],['dash'],...Array(60).fill([])]){
      p.step(DT,input(actions),tiles,()=>{},undefined,(...values)=>impacts.push(values));
    }
    expect(p.rolls).toBe(1);
    expect(p.slam).toBe(false);
    expect(impacts).toEqual([]);
  });
});
