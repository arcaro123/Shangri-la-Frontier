import {describe,expect,it} from 'vitest';
import {chartShape,chartStrokeWidths,clampChartCenter,overviewFrame,separatePin} from '../src/ui/chart-shape';

describe('Silhouette and overview',()=>{
  it('draws discovered corridors and distinguishes real walls from fog',()=>{
    const r={w:7,h:4,grid:['#######','#...###','##..=.#','#######']};
    const m=chartShape(r,(x)=>x<4,[]);
    expect(m.fills.route).toEqual([[1,1,4,2],[2,2,4,3]]);
    expect(m.frontier).toContainEqual([4,2,4,3]);
    expect(m.walls).not.toContainEqual([4,2,4,3]);
    expect(m.walls).toContainEqual([1,1,1,2]);
    expect(m.decks).toHaveLength(0);
    expect(m.bounds).toEqual({x0:1,y0:1,x1:4,y1:3});
  });
  it('only colors available land, finds platforms and keeps multiple known chambers',()=>{
    const r={w:9,h:3,grid:['#########','#.=.#..S#','#########']};
    const m=chartShape(r,()=>true,[{x:6,y:1.5,rx:1,ry:1,type:'haven'}]);
    expect(m.fills.route).toEqual([[1,1,4,2],[7,1,8,2]]);
    expect(m.fills.haven).toEqual([[5,1,7,2]]);
    expect(m.decks).toEqual([[2,1,3,1]]);
    expect(m.hazards).toEqual([[7,1,8,2]]);
  });
  it('frames an explored branch without stretching the room or including undiscovered space',()=>{
    const b={x0:50,y0:15,x1:280,y1:100},f=overviewFrame(900,480,b,[30,25]);
    expect([f.x,f.y]).toEqual([165,57.5]);
    expect(f.scale).toBeCloseTo(900*.81/230);
    expect(overviewFrame(900,480,undefined,[5,6])).toEqual({x:5,y:6,scale:1});
  });
});

it('manté el centre del mapa dintre de la zona cartografiada',()=>{
  const b={x0:2,y0:12,x1:75,y1:30};
  expect(clampChartCenter([-800,900],b,[34,21])).toEqual([2,30]);
  expect(clampChartCenter([45,25],b,[34,21])).toEqual([45,25]);
  expect(clampChartCenter([45,25],undefined,[34,21])).toEqual([34,21]);
});

it('keeps an exit or shortcut visible beside the player without shifting its anchor',()=>{
  expect(separatePin([45,44],[[45,44]],120,110,true)).toEqual([66,44]);
  expect(separatePin([110,44],[[110,44],[89,44]],120,110,true)).toEqual([109,65]);
  expect(separatePin([45,44],[[45,44]],120,110,false)).toBeUndefined();
  expect(separatePin([45,44],[],120,110,true)).toEqual([45,44]);
});

it('keeps an edge pin inside the atlas and fits thin corridors at distant zoom',()=>{
  expect(separatePin([0,5],[],180,110,true)).toEqual([11,11]);
  expect(separatePin([179,109],[],180,110,true)).toEqual([169,99]);
  for(const scale of [.3,.8,2,9]){
    const widths=chartStrokeWidths(scale);
    expect(widths.wall).toBeLessThan(scale);
    expect(widths.outer).toBeGreaterThan(widths.wall);
  }
});
