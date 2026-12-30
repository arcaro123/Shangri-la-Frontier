import {hasBiomeShape,type Landmark} from '../region';
import {important,px,tile,type Room} from './room';

/** Duplicate one-way spans crossing the same opening look like a second
 * bridge. Keep the upper mouth, but set the lower landing into one bank.
 * The shaft centre and at least three original support tiles stay intact. */
export function staggerRepeatedDecks(r:Room){
  if(!hasBiomeShape(r.routeLayout))return;
  for(let y=5;y<r.h-2;y++){
    const row=r.rows[y];
    for(let start=1;start<r.w-1;start++){
      if(row[start]!=='=')continue;
      let end=start;
      while(row[end+1]==='=')end++;
      const width=end-start+1;
      if(width>=4&&width<=9){
        const sameAbove=[2,3,4].find(d=>{
          const above=r.rows[y-d];
          return above[start-1]!=='='&&above[end+1]!=='='&&
            above.slice(start,end+1).every(t=>t==='=')&&
            Array.from({length:d-1},(_,i)=>r.rows[y-i-1])
              .every(between=>between.slice(start,end+1).every(t=>t==='.'));
        });
        if(sameAbove){
          // Preserve the middle landing and avoid making a notch flush
          // below a thick blind wall (which wouldn't read as a passage).
          const side=(start+y+r.id)%2?1:-1;
          const amount=width>=5?2:1;
          for(let i=0;i<amount;i++)row[side>0?end-i:start+i]='.';
        }
      }
      start=end;
    }
  }
}

export function fitSpikePlate(r:Room,o:Landmark){
  const origin=tile(o.x),floor=tile(o.y);
  // A shaft lip or a low overhead shelf hides the tell and leaves nowhere
  // to jump. Rehome on the same walking grade, preserving the save index.
  for(const off of [0,1,-1,2,-2,3,-3,4,-4,5,-5,6,-6]){
    const col=origin+off,x=px(col);
    if(col<3||col>=r.w-3||r.nearShaft(x,o.y,96))continue;
    if(r.marks.some(m=>m!==o&&important(m)&&Math.abs(m.x-x)<112&&Math.abs(m.y-o.y)<103))continue;
    if(![-2,-1,0,1,2].every(dx=>r.tile(col+dx,floor)==='#'&&
      [-1,-2,-3].every(dy=>r.tile(col+dx,floor+dy)==='.')))continue;
    if([-1,0,1].some(dx=>r.tile(col+dx,floor-4)==='='))continue;
    return off?{...o,x}:o;
  }
  return {...o,id:'retired'};
}
