import {expect,it} from 'vitest';
import {beastKey,fought,freeBestiary,recordFree} from '../src/ui/bestiary-record';
import type {JournalEntry} from '../src/animations/library';
const row=(id:string,sheet:string,boss=false):JournalEntry=>({id,sheet,boss,title:id,family:'',origin:'',behaviour:'',note:''});
const entries=[row('Mage','mage'),row('ArchMage','mage',true),row('GhostBoss','mage',true),row('Ratpenat','bat'),row('KingBoss','king',true)];
it('shows only proven kills, including exact guardians but no shared legacy silhouette',()=>{
  expect(fought(entries,{})).toEqual([]);
  expect(fought(entries,{mage:3,bat:2,king:1}).map(e=>e.id)).toEqual(['Ratpenat','KingBoss']);
  expect(fought(entries,{[beastKey('mage')]:1,GhostBoss:1}).map(e=>e.id)).toEqual(['Mage','GhostBoss']);
});
it('keeps free bestiary records separate from automatic campaign progress',()=>{
  const keys=new Map([['vortex.phaser.campaign.v1','keep']]);
  const storage={getItem:(key:string)=>keys.get(key)??null,setItem:(key:string,v:string)=>keys.set(key,v)};
  recordFree('Beast_mage',storage);recordFree('GhostBoss',storage);recordFree('bad key',storage);
  expect(freeBestiary(storage)).toEqual({Beast_mage:1,GhostBoss:1});
  expect(keys.get('vortex.phaser.campaign.v1')).toBe('keep');
});
