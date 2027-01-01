import {describe,expect,it} from 'vitest';
import {existsSync,readFileSync} from 'node:fs';
import {EnemyTransition,enemyTransitionProfiles} from '../src/animations/enemy-transition';
import {enemyPerformance} from '../src/rendering/enemy-performance';
import {attackTell} from '../src/enemies/tells';
import {Enemy} from '../src/enemies/enemy';
import type {Fixture} from '../src/core/types';

const neutral={x:0,y:0,sx:1,sy:1,angle:0};
const base={sheet:'skeleton',face:1,vx:110,vy:0,ground:true,flying:false,cycle:.2,walking:true,
  settled:false,wall:0,attack:neutral};
const fixturePath=existsSync('public/fixture/fixture.json')?'public/fixture/fixture.json':'phaser-audit/fixture.json';
const roster=(JSON.parse(readFileSync(fixturePath,'utf8')) as Fixture).roster!;
const tick=1/60;

describe('enemy visual transition coverage',()=>{
  it('covers each actual normal-enemy sheet, including every size and elite',()=>{
    const sheets=new Set<string>();
    for(const entry of Object.values(roster))for(const e of [...Object.values(entry.sizes),...Object.values(entry.elites)]){
      sheets.add(e.sheet);
      expect(enemyTransitionProfiles).toHaveProperty(e.sheet);
    }
    expect(new Set(Object.keys(enemyTransitionProfiles))).toEqual(sheets);
  });

  it('leaves normal attack timing and the original sheet untouched',()=>{
    for(const entry of Object.values(roster)){
      const spec=entry.sizes.mitja;
      const e=new Enemy({...spec,boss:false});
      e.enter('windup',.54);
      for(const ground of [true,false]){
        e.ground=ground;
        const before={...e},flow=new EnemyTransition();
        for(const t of [.54,.36,.15,.02]){
          e.timer=t;
          const tell=attackTell(e);
          expect(tell?.phase).toBe('prepare');
          const pose=flow.sample({...base,sheet:spec.sheet,walking:false,vx:0,ground,flying:spec.flying,attack:enemyPerformance(tell,ground,false)},tick);
          if(ground&&!spec.flying)expect(pose.y).toBe(0);
          expect(Math.abs(pose.x)).toBeLessThanOrEqual(3);
          expect(pose.sx).toBeGreaterThan(.94);
          expect(pose.sy).toBeGreaterThan(.9);
        }
        expect({...e,timer:before.timer}).toEqual(before);
      }
    }
  });

  it('lands with weight only at contact, and gradually settles instead of popping',()=>{
    const settle=(sheet:string)=>{
      const flow=new EnemyTransition();
      flow.sample({...base,sheet,ground:false,vy:450,walking:false},tick);
      const hit=flow.sample({...base,sheet,vx:0,ground:true,vy:0,walking:false,settled:true},tick);
      expect(hit.y).toBe(0);
      let still=hit;
      for(let i=0;i<36;i++)still=flow.sample({...base,sheet,vx:0,walking:false,settled:true},tick);
      expect(still).toEqual(neutral);
      return hit;
    };
    expect(settle('slime').sy).toBeLessThan(settle('skeleton').sy);
    expect(settle('golem').sy).toBeLessThan(settle('mage').sy);
    const spawn=new EnemyTransition();
    expect(spawn.sample({...base,sheet:'slime',vx:0,walking:false,settled:true},tick)).toEqual(neutral);
  });

  it('visually brakes a hard ground turn and banks a bat distinctly',()=>{
    const flow=new EnemyTransition();
    for(let i=0;i<15;i++)flow.sample(base,tick);
    const turn=flow.sample({...base,face:-1,vx:-110},tick);
    expect(turn.x).toBeGreaterThan(0);
    expect(turn.angle).toBeLessThan(2.1);
    let later=turn;
    for(let i=0;i<18;i++)later=flow.sample({...base,face:-1,vx:-110},tick);
    expect(later.angle).toBeLessThan(-1.5);
    const dive={...base,sheet:'bat',flying:true,ground:false,vx:170,vy:360};
    const bat=new EnemyTransition();
    let bank=bat.sample(dive,tick);
    for(let i=0;i<8;i++)bank=bat.sample(dive,tick);
    expect(bank.angle).toBeGreaterThan(6);
    expect(bat.sample(dive,tick,true)).toEqual(neutral);
    expect(bat.sample({...base,sheet:'bat',vx:0,walking:false,settled:true},tick)).toEqual(neutral);
  });

  it('leans into, but does not instantaneously snap between, attack phases',()=>{
    const flow=new EnemyTransition();
    const stance=(phase:'prepare'|'active',progress:number)=>({...base,walking:false,vx:0,attack:enemyPerformance({phase,progress,kind:'charge',face:1,intensity:1},true,false)});
    let wind=neutral;
    for(let i=0;i<8;i++)wind=flow.sample(stance('prepare',.96),tick);
    const release=flow.sample(stance('active',0),tick);
    expect(wind.x).toBeLessThan(-2);
    expect(release.x).toBeGreaterThan(wind.x);
    expect(release.x-wind.x).toBeLessThan(2.5);
    expect(release.y).toBe(0);
  });
});
