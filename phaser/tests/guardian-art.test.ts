import {readFileSync} from 'node:fs';
import {describe,expect,it} from 'vitest';
import {guardianPose,GuardianFlow,type GuardianState,type GuardianPose} from '../src/animations/guardian';
import type {Fixture} from '../src/core/types';

type Cases=Record<string,{sheet:string;rows:[GuardianState,GuardianPose][]}>;
const cases=JSON.parse(readFileSync('phaser-audit/guardian-traces.json','utf8')) as Cases;
const {clips}=JSON.parse(readFileSync('phaser-audit/fixture.json','utf8')) as Fixture;

describe('Guardian animation parity with the patched Python adapters',()=>{
  it('covers the eight approved guardians',()=>{
    expect(Object.keys(cases).sort()).toEqual([
      'ArchMage','BlackKnight','CapitaBoss','DragonBoss','GhostBoss','GolemBoss','KingBoss','SpiderQueen'
    ]);
  });
  for(const [name,{sheet,rows}] of Object.entries(cases)){
    it(name+' selects native layers, direction and opacity',()=>{
      const flow=new GuardianFlow();
      const roles=new Set<string>();
      const phases=new Set<number>();
      for(const [s,native] of rows){
        const pose=guardianPose(sheet,clips[sheet]??{},s,flow);
        roles.add(pose.role);
        if(s.phase)phases.add(s.phase);
        expect(pose,JSON.stringify(s)).toEqual(native);
        // Additional renders without a simulation step cannot advance the oscillator.
        expect(guardianPose(sheet,clips[sheet]??{},s,flow)).toEqual(native);
      }
      expect(roles).toContain('death');
      if(sheet==='king'||sheet==='dragon'){
        expect(phases).toEqual(new Set([1,2,3]));
        for(const role of ['phase','windup','attack_alt','land','recover','flight','idle_alt'])expect(roles).toContain(role);
        expect(rows.some(([,pose])=>pose.previous&&pose.alpha>0&&pose.alpha<1)).toBe(true);
      }
    });
  }
});
