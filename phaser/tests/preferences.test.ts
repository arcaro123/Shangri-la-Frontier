import {it,expect,afterEach} from 'vitest';
import {defaults,prefs,rebind,normalize,translate,keyName} from '../src/ui/preferences';
afterEach(()=>{Object.assign(prefs,defaults())});
it('swaps duplicate assignments and reserves navigation keys',()=>{
  expect(rebind('KeyJ','KeyK')).toBe(true);
  expect(translate('KeyK')).toBe('KeyJ');expect(translate('KeyJ')).toBe('KeyK');
  expect(rebind('KeyJ','KeyV')).toBe(false);expect(rebind('KeyJ','Escape')).toBe(false);
  expect(rebind('Space','KeyQ')).toBe(true);expect(translate('Space')).toBe('');
  expect(keyName('Space')).toBe('Q');
  expect(normalize(JSON.parse(JSON.stringify(prefs)))).toEqual(prefs);
});
it('discards corrupt mappings without muting sound or enabling invalid gains',()=>{
  const result=normalize({volume:-50,music:300,effects:'0',minimap:null,bindings:{KeyJ:'Enter'}});
  expect(result).toEqual({...defaults(),volume:0});
});
