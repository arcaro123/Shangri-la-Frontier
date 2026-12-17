import {readFileSync} from 'node:fs';
import {describe,expect,it} from 'vitest';
import {withClass} from '../src/classes/loadout';
import {advanceAttack} from '../src/combat/attack';
import {prepareAttack} from '../src/combat/prepare';
import {stepProjectiles} from '../src/combat/projectiles';
import type {Box,CombatModifiers,Fixture,Weapon} from '../src/core/types';
import {Enemy} from '../src/enemies/enemy';
import {Arena} from '../src/world/arena';

interface Trial{
  scenario:string;classId:string;wid:string;slot:number;kit:[string,string];
  combo:number;hp:number;ground:boolean;roll:number;previous:number|null;
  modifiers:CombatModifiers;weapon:Partial<Weapon>;activeMods:string[];
  target:Box&{armor:boolean};outcome:object;
}
const fixture:Fixture=JSON.parse(readFileSync('phaser-audit/fixture.json','utf8'));
const trials:Trial[]=JSON.parse(readFileSync('phaser-audit/modifier-traces.json','utf8'));
const dt=1/60;

function replay(ref:Trial){
  const f=withClass({...fixture,modifiers:ref.modifiers},ref.classId,ref.kit);
  const a=new Arena(f),p=a.p;
  const archer=f.actors.find(e=>e.sheet==='archer')!;
  const targets=Array.from({length:3},(_,i)=>new Enemy({
    ...archer,...ref.target,id:'target-'+i,hp:1000,maxHp:5000,face:-1
  }));
  a.enemies.splice(0,a.enemies.length,...targets);
  p.hp=ref.hp;
  p.rollCd=ref.roll;
  p.ground=ref.ground;
  a.skills.cooldowns[0]=5;a.skills.cooldowns[1]=8;
  const base=f.weapons[ref.wid],before=JSON.stringify(base);
  if(base.ammo)p.ammo[ref.wid]=p.ammoMax(ref.wid);
  const strike=prepareAttack(p,base,ref.combo,ref.slot,ref.previous);
  p.attack=strike;
  // Save the launch state before mastery effects are allowed to alter recovery.
  const snapshot=Object.fromEntries((Object.keys(ref.weapon) as (keyof Weapon)[])
    .map(key=>[key,strike.weapon[key]??null]));
  expect(snapshot).toEqual(ref.weapon);
  expect(strike.activeMods??[]).toEqual(ref.activeMods);
  let ticks=1;
  for(;ticks<=240;ticks++){
    if(!advanceAttack(strike,dt,f.classInfo.atk_speed,(attack,last)=>a.attack(attack,last)))break;
  }
  p.attack=null;
  const launches=a.shots.filter(s=>s.active).map(({kind,life,dmg,vx,pierce,explode})=>
    ({kind,life,dmg,vx,pierce,explode}));
  for(let i=0;i<24;i++)stepProjectiles(a,dt);
  expect(JSON.stringify(base)).toBe(before);
  return {ticks,launches,hp:p.hp,shield:p.shield,shieldT:p.shieldT,roll:p.rollCd,vy:p.vy,
    skills:a.skills.cooldowns,ammo:p.ammo[ref.wid]??null,recovery:strike.weapon.recovery,
    targets:a.enemies.map(e=>({damage:1000-e.hp,slow:e.slow,poison:e.poison,stun:e.stun,vx:e.vx}))};
}

describe('Modified attacks against the installed Python game',()=>{
  it('covers both slots, every weapon and affix, and the two guild paths per class',()=>{
    const weapons=Object.keys(fixture.weapons);
    for(const mode of ['base','engraved','legendary']){
      const rows=trials.filter(t=>t.scenario===mode);
      expect(rows.map(t=>[t.wid,t.combo])).toEqual(weapons.flatMap(id=>
        Array.from({length:fixture.weapons[id].combo},(_,i)=>[id,i])));
    }
    const names=trials.map(t=>t.scenario);
    for(const key of Object.keys(fixture.rules!.affixes)){
      expect(names).toContain('affix-'+key+'-True');
      if(fixture.rules!.affixes[key][6]!=='always')expect(names).toContain('affix-'+key+'-False');
    }
    for(const cid of Object.keys(fixture.classes!)){
      for(const path of [0,1])expect(names).toContain('guild-'+cid+'-'+path);
    }
    expect(new Set(trials.map(t=>t.slot))).toEqual(new Set([0,1]));
  });
  for(const trial of trials){
    it([trial.scenario,trial.wid,trial.combo].join(' '),()=>{
      expect(replay(trial)).toEqual(trial.outcome);
    });
  }
});
