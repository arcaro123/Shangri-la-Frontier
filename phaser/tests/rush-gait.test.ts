import {expect,it} from 'vitest';
import {RushGait,rushKind} from '../src/animations/rush-gait';

const charge={sheet:'ogre',state:'charge',face:1,vx:430,ground:true,dead:false,flying:false,stun:0};
it('selects only the actual width-covering portion of a ground attack',()=>{
  expect(rushKind(charge)).toBe('ogre');
  expect(rushKind({...charge,sheet:'knight',state:'idle',action:'bash'})).toBe('knight');
  expect(rushKind({...charge,sheet:'minotaur'})).toBe('minotaur');
  for(const flags of [{ground:false},{flying:true},{tele:.1},{vx:-430},{vx:0},{stun:.3},{dead:true},{state:'idle'}])
    expect(rushKind({...charge,...flags})).toBeUndefined();
});
it('cycles authored steps by ground displacement and resets on a reversal',()=>{
  const gait=new RushGait();
  expect(gait.sample('ogre',1,200,100,13).index).toBe(0);
  expect(gait.sample('ogre',1,238,100,13).index).toBe(5);
  expect(gait.sample('ogre',1,238,100,13).index).toBe(5);
  expect(gait.sample('ogre',1,289,100,13).index).toBe(0);
  expect(gait.sample('ogre',-1,285,100,13).index).toBe(0);
  expect(gait.sample('ogre',-1,247,100,13).index).toBe(5);
});
