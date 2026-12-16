import {describe,it,expect} from 'vitest';
import {CueGate} from '../src/audio/gate';
import type {AudioSpec} from '../src/core/types';
const spec:AudioSpec={durations:{a:.3,b:.2,c:.2},music:{},musicGain:.56,events:{slash:{clips:['a'],group:'attack',gain:.44,cooldown:.18,gap:.105,priority:1},hit:{clips:['b'],group:'impact',gain:.42,cooldown:.15,gap:.13,priority:2},hurt:{clips:['c'],group:'impact',gain:.42,cooldown:.24,gap:.13,priority:4}}};
describe('native audio admission',()=>{
 it('permits a higher-ranked impact after its native gap, never concurrent weak attacks',()=>{
  const g=new CueGate(spec);expect(g.admit('slash',0)).toBe(true);g.commit('slash',0,.3);
  expect(g.admit('hit',.01)).toBe(false);expect(g.admit('hit',.02)).toBe(true);g.commit('hit',.02,.2);
  expect(g.admit('slash',.19)).toBe(false);expect(g.admit('hurt',.1)).toBe(false);
  expect(g.admit('hurt',.16)).toBe(true);g.commit('hurt',.16,.2);
  expect(g.admit('slash',.4)).toBe(false);expect(g.admit('slash',.42)).toBe(true);
 })
});
