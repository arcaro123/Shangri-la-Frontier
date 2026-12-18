import {existsSync,readFileSync} from 'node:fs';
import {describe,expect,it} from 'vitest';
import {GuardianFlow} from '../src/animations/guardian';
import {sampleGuardian} from '../src/animations/guardian-layer';
import {enemyAlpha,enemyPose,type Pose} from '../src/animations/poses';
import type {Fixture,Input} from '../src/core/types';
import {encounter} from '../src/enemies/duel';
import {Arena} from '../src/world/arena';

const base=JSON.parse(readFileSync('phaser-audit/fixture.json','utf8')) as Fixture;
const idle:Input={held:new Set(),pressed:new Set()};
function select(q:string){return encounter(base,new URLSearchParams(q))}

describe('Guardian practice',()=>{
  it('keeps the reference room intact and ignores unsupported selection',()=>{
    for(const q of ['bench=1&guardia=KingBoss&fase=3','guardia=__proto__','guardia=constructor','guardia=Mage']){
      expect(select(q)).toBe(base);
    }
    const f=select('guardia=DragonBoss&fase=5&duel=Knight&pols=2');
    expect(f.actors).toHaveLength(1);
    expect(f.actors[0].sheet).toBe('dragon');
    expect(f.startPhase).toBe(1);
    expect(f.fracture).toBe(0);
    expect(base.actors).toHaveLength(4);
    expect(Object.keys(base.bosses!)).toHaveLength(8);
  });

  for(const [id,spec] of Object.entries(base.bosses!))it(id+' plays all three phases with valid art through defeat',()=>{
    for(const phase of [1,2,3]){
      const f=select('guardia='+id+'&fase='+phase+'&pols=1');
      expect(f.fracture).toBe(5);
      const a=new Arena(f),flow=new GuardianFlow();
      const controller=a.director??a.ogre;
      const boss=controller.e;
      expect(!!a.guardian).toBe(id==='CapitaBoss');
      expect(controller.phase()).toBe(phase);
      expect(boss.hp).toBeCloseTo(spec.maxHp*[1,.66,.33][phase-1]);
      expect(spec.hp).toBe(spec.maxHp);
      for(const key of Object.keys(f.art))expect(existsSync('public/fixture/'+key+'.png'),key).toBe(true);
      function check({sheet,index,scale,anchor}:Pose,alpha:number){
        if(!(Number.isInteger(index)&&index>=0&&index<f.art[sheet]&&alpha>=0&&alpha<=1&&
            scale>0&&Number.isFinite(scale+anchor[0]+anchor[1]))){
          throw Error(id+' phase '+phase+' tick '+a.ticks+' '+sheet+' '+index+' alpha '+alpha);
        }
      }
      a.p.invuln=30;
      let blended=false;
      for(let i=0;i<660;i++){
        if(i===540)a.hit(boss,2*spec.maxHp,1,0,['magic']);
        a.step(1/60,idle);
        for(const actor of a.enemies){
          if(actor===boss&&a.director){
            const frame=sampleGuardian(a.director,flow);
            check(frame.pose,frame.alpha);
            if(frame.previous){
              check(frame.previous.pose,frame.previous.alpha);
              blended=true;
            }
            if(i===659)expect(frame.alpha).toBe(0);
          }else check(enemyPose(f,actor,actor===boss?a.guardian:undefined),enemyAlpha(f,actor));
        }
      }
      expect(blended).toBe(!!a.director?.major);
      expect(controller.history.length).toBeGreaterThan(0);
      expect(a.enemies.every(e=>e.dead)).toBe(true);
      expect(a.p.hp).toBe(a.p.maxHp);
    }
  });

  it('clears live and queued summons, hostile shots and delayed hazards on defeat',()=>{
    const a=new Arena(select('guardia=SpiderQueen'));
    const boss=a.director!.e;
    a.summon('Spider',100,a.f.floor);
    a.step(1/60,idle);
    expect(a.enemies).toHaveLength(2);
    a.summon('Spider',150,a.f.floor);
    a.director!.hazard(()=>boss,1,5,.3);
    const hostile=a.shot(100,50,0,0,3,0,true)!;
    const allied=a.shot(100,50,0,0,3,0,false)!;
    a.hit(boss,2*boss.maxHp,1,0);
    expect(a.hazards).toHaveLength(0);
    expect(hostile.active).toBe(false);
    expect(allied.active).toBe(true);
    a.step(1/60,idle);
    expect(a.enemies).toHaveLength(2);
    expect(a.enemies.every(e=>e.dead)).toBe(true);
  });
});
