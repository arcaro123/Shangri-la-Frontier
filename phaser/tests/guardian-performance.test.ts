import {guardianArticulation,guardianLimbOffset} from '../src/animations/guardian-articulation';
import {expect,it} from 'vitest';
import {guardFamily,guardIntent,releaseProgress,windupProgress} from '../src/animations/guardian-performance';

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

it('uses independent wrist, support arm and torso gestures without rotating the drawing',()=>{
  const shield=guardianArticulation('knight','bash',.10,.70,0)!;
  const slash=guardianArticulation('knight','combo',.10,.70,0)!;
  const stone=guardianArticulation('golem','slam',.10,.70,0)!;
  const spell=guardianArticulation('mage','ring',.10,.70,0)!;
  expect(guardianLimbOffset(shield,46,75)).not.toEqual(guardianLimbOffset(slash,46,75));
  expect(guardianLimbOffset(stone,93,64)[1]).toBeLessThan(-2);
  expect(guardianLimbOffset(spell,25,59)[1]).toBeLessThan(-2);
  expect(guardianLimbOffset(spell,9,119)).toEqual([0,0]);
  expect(guardianArticulation('mage','ring',0,.6,2)).toBeUndefined();
  expect(guardianArticulation('spider','pounce',.10,.6,0)).toBeUndefined();
});
