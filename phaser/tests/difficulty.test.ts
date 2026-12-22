import {readFileSync} from 'node:fs';
import {describe,expect,it} from 'vitest';
import type {EnemySize,Fixture,Input} from '../src/core/types';
import {combatProfile,difficulty} from '../src/enemies/difficulty';
import {encounter} from '../src/enemies/duel';
import {Arena} from '../src/world/arena';

const base=JSON.parse(readFileSync('phaser-audit/fixture.json','utf8')) as Fixture;
type Trial={
  kind:string;size:EnemySize;elite:boolean;boss:boolean;split:boolean;level:number;returning:boolean;
  trial:number;fracture:number;hp:number;dmg:number;contact:number;cool:number;flasks:number
};
const trials=JSON.parse(readFileSync('phaser-audit/difficulty-traces.json','utf8')) as Trial[];
const idle:Input={held:new Set(),pressed:new Set()};
function select(q:string){return encounter(base,new URLSearchParams(q))}

describe('Combat difficulty against installed campaign constructors',()=>{
  it('covers both acts, eight biomes, three legacy settings and five fractures',()=>{
    expect(trials).toHaveLength(3840);
    expect(new Set(trials.map(t=>[t.level,t.returning,t.trial,t.fracture].join())).size).toBe(128);
    expect(new Set(trials.map(t=>t.kind)).size).toBe(18);
  });
  for(const [i,name] of base.difficultyRules!.names.entries())it(name+' matches native health, attack, contact, cooldown and flask supply',()=>{
    const cases=trials.filter(t=>t.level===i);
    expect(cases).toHaveLength(480);
    for(const row of cases){
      const q=new URLSearchParams({bioma:String(i),prova:String(row.trial),fractura:String(row.fracture),retorn:row.returning?'1':'0'});
      q.set(row.boss?'guardia':'duel',row.kind);
      q.set('mida',row.size);
      if(row.elite)q.set('elit','1');
      const f=encounter(base,q);
      if(row.split)f.actors=[combatProfile(f,f.roster!.Slime.children![row.size]!)];
      const a=new Arena(f),e=a.enemies[0];
      e.cool=e.stun=1;
      a.step(1/60,idle);
      const actual=[e.hp,e.maxHp,e.spec.dmg,e.spec.contact!,e.cool,a.p.flasks];
      const expected=[row.hp,row.hp,row.dmg,row.contact,row.cool,row.flasks];
      if(!actual.every((v,k)=>Math.abs(v-expected[k])<1e-8)){
        throw Error(JSON.stringify({row,actual,expected}));
      }
    }
  });
  it('keeps scaling out of the comparison and never stacks a fracture with a legacy trial',()=>{
    const q='bioma=7&retorn=1&fractura=2&prova=1&pols=1';
    expect(select(q)).toBe(base);
    expect(select('bench=1&guardia=KingBoss&'+q)).toBe(base);
    const f=select('guardia=ArchMage&'+q);
    expect(f.practice).toEqual({level:7,returning:true,fracture:2,trial:0});
    expect(f.fracture).toBe(2);
    expect(difficulty(base,new URLSearchParams('bioma=10&retorn=true&prova=-1&fractura=999')).practice)
      .toEqual({level:null,returning:false,fracture:0,trial:0});
    const pulse=select('guardia=KingBoss&pols=1');
    expect(pulse.fracture).toBe(5);
    expect(new Arena(pulse).p.flasks).toBe(2);
  });
  it('applies the same level to reinforcements, slime children and summoned minions',()=>{
    const q='&bioma=6&retorn=1&prova=2';
    const group=select('duel=Golem&parella=1'+q);
    expect(group.actors[1].hp).toBe(select('duel=Skeleton'+q).actors[0].hp);
    const boss=new Arena(select('guardia=ArchMage'+q));
    const bat=boss.summon('Flyer',200,150)!;
    expect(bat.maxHp).toBe(select('duel=Flyer&mida=petit'+q).actors[0].maxHp);
    const slimes=new Arena(select('duel=Slime&mida=gran'+q));
    slimes.hit(slimes.enemies[0],10000,1,0);
    slimes.step(1/60,idle);
    expect(slimes.enemies).toHaveLength(3);
    const child=trials.find(t=>t.split&&t.size==='mitja'&&t.level===6&&t.trial===2&&t.returning)!;
    for(const e of slimes.enemies.slice(1))expect(e.hp).toBeCloseTo(child.hp,8);
  });
  it('uses the requested initial phase for non-integer scaled health',()=>{
    for(const id of Object.keys(base.bosses!))for(let level=0;level<8;level++)for(const phase of [2,3]){
      const a=new Arena(select('guardia='+id+'&fase='+phase+'&bioma='+level+'&retorn=1&prova=1'));
      expect((a.director??a.ogre).phase()).toBe(phase);
    }
  });
});
