import {smooth,unit,type GuardFamily} from './guardian-performance';
import type {XY} from './boss-rig';

type Family=Exclude<GuardFamily,'dragon'|'king'>;
type Joints=[front:XY,support:XY,body:XY,loose:XY];
type Score=[load:Joints,hit:Joints];
type Focus=[x:number,y:number,rx:number,ry:number];
const anatomy:Record<Family,[Focus,Focus,Focus,Focus]>={
  ogre:[[77,59,32,28],[45,83,27,22],[58,49,26,25],[27,56,19,24]],
  golem:[[93,64,28,25],[40,62,29,25],[61,49,28,25],[61,85,31,20]],
  spider:[[82,77,28,17],[29,72,29,24],[63,61,24,17],[103,76,21,24]],
  ghost:[[100,55,29,22],[19,51,19,32],[63,49,24,24],[41,98,35,28]],
  knight:[[89,48,35,31],[46,75,23,25],[62,52,24,22],[25,88,23,29]],
  mage:[[102,57,25,22],[25,59,20,37],[63,51,24,22],[48,90,35,25]],
};

// [working limb, counterbalance, chest/head, loose material/rear support].
// These are small local offsets over hand-drawn atlas cels. The same
// sampler never translates or rotates the sprite root.
const motions:Record<Family,Record<string,Score>>={
  ogre:{
    charge:[[[-3,-3],[-1,2],[-1,3],[2,1]],[[5,-1],[-2,1],[3,0],[-4,2]]],
    slam:[[[-2,-6],[-2,-3],[-2,-2],[2,1]],[[1,6],[-2,3],[2,4],[-3,1]]],
    swipe:[[[-6,-4],[-3,-1],[-2,0],[2,1]],[[6,2],[3,0],[3,1],[-4,2]]],
  },
  golem:{
    slam:[[[-1,-6],[-2,-5],[0,-3],[0,2]],[[2,6],[1,5],[0,4],[-1,2]]],
    throw:[[[-4,-6],[2,1],[-1,-1],[0,1]],[[5,-3],[-3,2],[1,0],[1,1]]],
    punch:[[[-6,1],[1,-1],[-2,2],[0,1]],[[7,-1],[-3,1],[2,1],[0,0]]],
  },
  spider:{
    web:[[[-3,-2],[0,1],[-1,1],[2,0]],[[6,2],[-1,1],[2,0],[-2,2]]],
    threads:[[[-3,-4],[2,-1],[-2,0],[4,-2]],[[5,-1],[-3,0],[2,1],[5,4]]],
    summon:[[[-1,4],[0,-2],[0,2],[3,-2]],[[1,-5],[-3,2],[0,-3],[-3,2]]],
  },
  ghost:{
    ring:[[[-4,-3],[3,1],[0,-2],[-3,1]],[[5,-1],[-2,-2],[1,0],[-5,4]]],
    dash:[[[-4,1],[-2,0],[-3,-1],[-3,2]],[[7,-1],[4,0],[3,1],[-8,-2]]],
    vanish:[[[-2,-5],[2,0],[-1,-3],[3,3]],[[4,2],[-3,-2],[1,-1],[-7,1]]],
  },
  knight:{
    combo:[[[-5,-4],[1,1],[-1,2],[3,1]],[[6,3],[-2,0],[2,1],[-5,1]]],
    bash:[[[-3,3],[-5,-1],[-2,2],[3,0]],[[3,-1],[7,0],[2,1],[-5,1]]],
    leap:[[[-2,-5],[-2,2],[-1,2],[2,1]],[[5,-6],[-3,0],[1,-2],[-4,3]]],
    demolition:[[[-1,7],[0,1],[-1,3],[2,1]],[[3,6],[0,3],[1,4],[-4,3]]],
  },
  mage:{
    barrage:[[[-3,-3],[0,2],[-1,1],[-3,1]],[[6,-2],[0,-1],[1,0],[-4,2]]],
    ring:[[[-3,1],[1,-6],[0,-2],[-4,2]],[[4,-3],[-2,5],[1,1],[-5,2]]],
    summon:[[[-2,-2],[1,-3],[0,-2],[2,2]],[[3,-4],[0,-3],[1,0],[-4,1]]],
    blink:[[[-3,1],[1,0],[-1,-2],[3,2]],[[2,-1],[-3,0],[1,-2],[-4,3]]],
  },
};
export type GuardianArticulation={family:Family;action:string;phase:'load'|'hit';power:number};

export function guardianArticulation(
 family:GuardFamily,action:string|null,tele:number,tell:number,age:number,
):GuardianArticulation|undefined{
  if(family==='dragon'||family==='king'||!action||!motions[family][action])return;
  const phase=tele>0?'load':'hit';
  const power=phase==='load'?smooth(1-tele/Math.max(.001,tell,tele)):
    age>=0&&age<.52?smooth(age/.082)*(1-smooth((age-.11)/.41)):0;
  // Stable raster samples; no paint per animation-frame repeat.
  const key=Math.round(power*12)/12;
  return key>0?{family,action,phase,power:key}:undefined;
}

export function guardianLimbOffset(s:GuardianArticulation,x:number,y:number):XY{
  const points=anatomy[s.family],score=motions[s.family][s.action][s.phase==='load'?0:1];
  let dx=0,dy=0,total=0;
  for(let i=0;i<points.length;i++){
    const [cx,cy,rx,ry]=points[i],d=Math.hypot((x-cx)/rx,(y-cy)/ry);
    const w=smooth(unit(1-d/1.26));
    if(!w)continue;
    const lag=s.phase==='hit'&&i===3?.76:1;
    dx+=score[i][0]*w*lag;dy+=score[i][1]*w*lag;total+=w;
  }
  const scale=s.power/Math.max(1,total);
  return [dx*scale,dy*scale];
}
