import {expect,it} from 'vitest';
import {guardFamily,guardGesture,guardIntent,releaseProgress,windupProgress} from '../src/animations/guardian-performance';

it('gives each guardian a family, including the captain rematch controller',()=>{
  const roster=['CapitaBoss','GolemBoss','SpiderQueen','GhostBoss','BlackKnight','ArchMage','DragonBoss','KingBoss'];
  expect(new Set(roster.map(guardFamily)).size).toBe(8);
  expect(roster.every(id=>guardFamily(id))).toBe(true);
  expect(guardIntent('web')).not.toBe(guardIntent('barrage'));
});

it('does not lead the source countdown or retain a release after recovery',()=>{
  expect(windupProgress(.8,.8)).toBe(0);
  expect(windupProgress(.1,.8)).toBeGreaterThan(.9);
  expect(windupProgress(0,.8)).toBe(0);
  expect(releaseProgress(-.001,.50)).toBeUndefined();
  expect(releaseProgress(.25,.50)).toBe(.5);
  expect(releaseProgress(.5,.50)).toBeUndefined();
});

it('distinguishes a shield charge from a stone slam, and mirrored leg and casting gestures',()=>{
  const knight=guardGesture('knight','bash',1,.1,.70,0,false);
  const stone=guardGesture('golem','slam',1,.1,.70,0,false);
  expect(Math.abs(knight.angle)).toBeGreaterThan(2*Math.abs(stone.angle));
  const spider=guardGesture('spider','pounce',-1,.1,.60,0,false);
  const front=guardGesture('spider','pounce',1,.1,.60,0,false);
  expect(front.x).toBe(-spider.x);
  expect(front.angle).toBe(-spider.angle);
  const spark=guardGesture('mage','ring',1,0,.60,.1,false),lunge=guardGesture('knight','bash',1,0,.60,.1,false);
  expect(spark.angle).toBeLessThan(0);
  expect(lunge.angle).toBeGreaterThan(0);
  expect(guardGesture('mage','ring',1,0,.60,2,false)).toEqual({x:0,y:0,angle:0});
});
