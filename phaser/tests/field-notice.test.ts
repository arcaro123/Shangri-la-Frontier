import {expect,it} from 'vitest';
import {Expedition} from '../src/world/expedition';

it('hides an introduction when an encounter starts, but keeps warnings',()=>{
  const state={arena:{p:{hp:100}},active:undefined as {kind:string}|undefined};
  const shown=Object.getOwnPropertyDescriptor(Expedition.prototype,'visibleNotice')!.get!.bind(state);
  Expedition.prototype.say.call(state,'Segueix el camí',4,true);
  expect(shown()).toBe('Segueix el camí');
  state.active={kind:'boss'};
  expect(shown()).toBe('');
  Expedition.prototype.say.call(state,'Esquiva les flames',2);
  expect(shown()).toBe('Esquiva les flames');
  state.arena.p.hp=0;
  expect(shown()).toBe('');
});
