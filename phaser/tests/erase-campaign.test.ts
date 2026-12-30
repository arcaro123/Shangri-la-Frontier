import {it,expect} from 'vitest';
import {eraseCampaign,hasCampaignData} from '../src/saves/erase-campaign';
import {slot} from '../src/saves/slots';

it('clears only the three campaign records and never clears settings or free expedition',()=>{
  const free='vortex.phaser.free.v1',prefs='vortex.phaser.preferences.v1';
  const data=new Map(Object.values(slot).map(k=>[k,'campaign']));
  data.set(free,'free');data.set(prefs,'preferences');
  const storage={getItem:(key:string)=>data.get(key)??null,removeItem:(key:string)=>void data.delete(key)};
  expect(hasCampaignData(storage)).toBe(true);
  eraseCampaign(storage);
  expect(hasCampaignData(storage)).toBe(false);
  expect([...data]).toEqual([[free,'free'],[prefs,'preferences']]);
});

it('finds a recoverable campaign even when the active record is absent',()=>{
  expect(hasCampaignData({getItem:key=>key===slot.backup?'backup':null,removeItem:()=>{}})).toBe(true);
});
