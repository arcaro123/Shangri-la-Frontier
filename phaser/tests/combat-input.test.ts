import {expect,it} from 'vitest';
import {CombatInput} from '../src/core/combat-input';

it('keeps walking when a second physical binding is released',()=>{
  const keys=new CombatInput();
  keys.press('KeyD','right');
  expect(keys.read().pressed).toEqual(new Set(['right']));
  keys.press('ArrowRight','right');
  keys.release('KeyD');
  expect(keys.read()).toEqual({held:new Set(['right']),pressed:new Set()});
  keys.release('ArrowRight');
  expect(keys.read().held.size).toBe(0);
});

it('does not interrupt a keyboard charge when a mouse button is released',()=>{
  const keys=new CombatInput();
  keys.press('KeyJ','attack');
  keys.read();
  keys.press('mouse:0','attack');
  keys.release('mouse:0');
  keys.release('mouse:2');
  expect(keys.read()).toEqual({held:new Set(['attack']),pressed:new Set()});
  keys.release('KeyJ');
  expect(keys.read().held.size).toBe(0);
});

it('queues a quick tap once but drops old input after a focus change',()=>{
  const keys=new CombatInput();
  keys.press('Space','jump');
  keys.press('Space','jump');
  keys.release('Space');
  expect(keys.read()).toEqual({held:new Set(),pressed:new Set(['jump'])});
  expect(keys.read().pressed.size).toBe(0);
  keys.press('KeyC','dash');
  keys.clear();
  keys.release('KeyC');
  expect(keys.read()).toEqual({held:new Set(),pressed:new Set()});
  keys.press('KeyC','dash');
  expect(keys.read().pressed).toEqual(new Set(['dash']));
});
