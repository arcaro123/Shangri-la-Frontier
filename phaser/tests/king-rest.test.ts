import {describe,expect,it} from 'vitest';
import {restMesh,restSocket,kingRestAnatomy as anatomy} from '../src/animations/king-rest';
import {collapseTimes,finalCollapseFrame} from '../src/rendering/final-collapse-timing';

const rest={study:0,reach:0,recoil:0};

describe('grounded King pose',()=>{
  it('starts on an undeformed authored cel and keeps the lower body on the ground',()=>{
    const base=restMesh(anatomy,rest);
    expect(base.posed).toEqual(base.grid.points);
    const gesture=restMesh(anatomy,finalCollapseFrame(collapseTimes.fire));
    for(const point of [[24,60],[64,65],[85,70]] as [number,number][])
      expect(restSocket(gesture,point)).toEqual(point);
  });
  it('moves the head before the arm and anchors the attack to the lifted wrist',()=>{
    const stir=restMesh(anatomy,finalCollapseFrame(collapseTimes.stir+430));
    const aim=restMesh(anatomy,finalCollapseFrame(collapseTimes.fire));
    const easy=restMesh(anatomy,finalCollapseFrame(collapseTimes.fire,true),true);
    expect(restSocket(stir,anatomy.head)[1]).toBeLessThan(anatomy.head[1]-1);
    expect(restSocket(stir,anatomy.hand)[1]).toBeCloseTo(anatomy.hand[1],0);
    expect(restSocket(aim,anatomy.hand)[1]).toBeLessThan(anatomy.hand[1]-5);
    expect(restSocket(easy,anatomy.hand)[1]).toBeGreaterThan(restSocket(aim,anatomy.hand)[1]);
    expect(restSocket(aim,anatomy.elbow)[1]).toBeCloseTo(anatomy.elbow[1],0);
  });
  it('does not fold or tear triangles between the authored beats',()=>{
    for(const reduced of [false,true])for(let t=0;t<=collapseTimes.end;t+=40){
      const m=restMesh(anatomy,finalCollapseFrame(t,reduced),reduced);
      for(const [a,b,c] of m.grid.faces){
        const [x,y]=m.posed[a],[x1,y1]=m.posed[b],[x2,y2]=m.posed[c];
        if((x1-x)*(y2-y)-(y1-y)*(x2-x)<27)throw Error('folded shoulder or wrist triangle at '+t);
      }
    }
  });
});
