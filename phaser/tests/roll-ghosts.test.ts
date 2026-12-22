import {describe,it,expect} from 'vitest';
import {PlayerVisualMotion,rollGhostAlpha} from '../src/animations/player-motion';
describe('Native roll afterimages',()=>{
 it('captures authored roll poses and fades over 0.22 seconds',()=>{
  const v=new PlayerVisualMotion();v.recordRoll(20,30,-1,.17);
  expect(v.ghosts[0]).toEqual({x:20,y:30,face:-1,index:6,life:.22});
  expect(rollGhostAlpha(.22)).toBeCloseTo(125/255);
  v.ageGhosts(.11);expect(rollGhostAlpha(v.ghosts[0].life)).toBeCloseTo(62/255);
  v.ageGhosts(.12);expect(v.ghosts).toEqual([]);
 });
 it('keeps bounded cosmetic memory',()=>{
  const v=new PlayerVisualMotion();
  for(let i=0;i<60;i++)v.recordRoll(i,0,1,.34);
  expect(v.ghosts.length).toBe(16);
  expect(v.ghosts[0].x).toBe(44);
 });
});
