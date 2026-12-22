import {it,expect,afterEach} from 'vitest';
import {defaults,prefs,rebind,normalize,translate,keyName} from '../src/ui/preferences';
afterEach(()=>{Object.assign(prefs,defaults())});
it('swaps duplicate assignments and reserves navigation keys',()=>{
  expect(rebind('KeyJ','KeyK')).toBe(true);
  expect(translate('KeyK')).toBe('KeyJ');expect(translate('KeyJ')).toBe('KeyK');
  expect(rebind('KeyJ','KeyV')).toBe(false);expect(rebind('KeyJ','Escape')).toBe(false);
  expect(rebind('Space','KeyQ')).toBe(true);expect(translate('Space')).toBe('KeyQ');
  expect(keyName('Space')).toBe('Q');
  expect(normalize(JSON.parse(JSON.stringify(prefs)))).toEqual(prefs);
});
it('discards corrupt mappings without muting sound or enabling invalid gains',()=>{
  const result=normalize({volume:-50,music:300,effects:'0',minimap:null,bindings:{KeyJ:'Enter'}});
  expect(result).toEqual({...defaults(),volume:0});
});

it('moves the old map default to Q without losing custom bindings',()=>{
  const {KeyQ,...older}=defaults().bindings;
  expect(keyName('KeyQ')).toBe('Q');
  expect(normalize({bindings:{...older,KeyM:'KeyM'}}).bindings).toEqual(defaults().bindings);
  const displaced=normalize({bindings:{...older,KeyM:'KeyM',KeyJ:'KeyQ'}});
  expect(displaced.bindings.KeyQ).toBe('KeyQ');expect(displaced.bindings.KeyJ).toBe('KeyM');
  expect(normalize({bindings:{...older,KeyM:'Digit4'}}).bindings.KeyQ).toBe('Digit4');
});
