import {readFileSync} from 'node:fs';
import {describe,expect,it} from 'vitest';
import type {Fixture} from '../src/core/types';
import {creatureAlpha,creatureFacing,creaturePose,type CreatureState} from '../src/animations/creature';

type Sample=[CreatureState,[role:string,index:number,face:number,alpha:number]];
const fixture:Fixture=JSON.parse(readFileSync('phaser-audit/fixture.json','utf8'));
const traces:Record<string,Sample[]>=JSON.parse(readFileSync('phaser-audit/creature-traces.json','utf8'));

describe('Ordinary enemies · installed Pygame drawing routines',()=>{
  it('covers the 54 authored sheets for the ten approved species',()=>{
    expect(Object.keys(traces).sort()).toEqual([
      'archer','bat','golem','knight','mage','minotaur','ogre','skeleton','slime','spider',
    ]);
    const sheets=new Set<string>();
    for(const [name,rows] of Object.entries(traces)){
      const roles=new Set(rows.map(([,frame])=>frame[0]));
      expect([...roles].sort()).toEqual(Object.keys(fixture.clips[name]).sort());
      for(const role of roles)sheets.add(name+'_'+role);
    }
    expect(sheets.size).toBe(54);
  });

  for(const [name,rows] of Object.entries(traces)){
    it(name+' selects the native frame, facing and opacity',()=>{
      const clips=fixture.clips[name];
      for(const [e,expected] of rows){
        const {role,index}=creaturePose(name,clips,e);
        const face=creatureFacing(e,role);
        const alpha=Math.round(creatureAlpha(name,clips,e)*255);
        expect([role,index,face,alpha],e.state+' at '+e.age+'s').toEqual(expected);
      }
    });
  }
});
