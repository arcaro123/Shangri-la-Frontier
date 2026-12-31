import type Phaser from 'phaser';
import {ink,stoneMix} from '../rendering/world-material';
import {TILE} from '../world/region';

type Bay=readonly [string,number,number,...unknown[]];
type Course={left:number;right:number;top:number;floor:number};

/** The seam can be recessed only where there's headroom over the real floor.
 * Split that strip at steps rather than laying a fake floor across the gap. */
export function hallJoins(grid:readonly string[],bays:readonly Bay[]){
  const courses:Course[]=[];
  for(let i=1;i<bays.length;i++){
    const [,a,ay]=bays[i-1],[,b,by]=bays[i];
    const left=a*TILE+16+208,right=b*TILE+16-208;
    for(let x=left;x<right;){
      const col=Math.floor(x/TILE),end=Math.min(right,(col+1)*TILE);
      let row:number|undefined;
      for(let y=Math.min(ay,by)-1;y<=Math.max(ay,by)+1;y++)
        if(grid[y]?.[col]==='#'&&grid[y-1]?.[col]==='.'&&grid[y-2]?.[col]==='.'&&grid[y-3]?.[col]==='.'){
          row=y;break;
        }
      if(row!==undefined){
        let ceiling=row-3;
        while(ceiling>row-6&&grid[ceiling-1]?.[col]==='.')ceiling--;
        const floor=row*TILE,top=Math.max(ceiling*TILE,floor-127),previous=courses.at(-1);
        if(previous?.right===x&&previous.floor===floor&&previous.top===top)previous.right=end;
        else courses.push({left:x,right:end,top,floor});
      }
      x=end;
    }
  }
  return courses;
}

export function paintHallJoin(g:Phaser.GameObjects.Graphics,{left,right,top,floor}:Course,stage:number){
  const w=right-left;
  const repaired=stage>=2;
  const shadow=repaired?0x252327:0x201e23;
  // A rear-wall recess, never a traversable ledge. Its upper edge is broken
  // with short courses, not an uninterrupted high-contrast stripe.
  for(let y=floor-14,j=0;y>=top;y-=14,j++){
    const inset=Math.floor(j*j/7);
    if(w-inset*2<3)break;
    g.fillStyle(shadow,.88).fillRect(left+inset,y,w-2*inset,14);
    for(let x=left+(j%2)*12;x<right;x+=26){
      const a=Math.max(x,left+inset),b=Math.min(x+24,right-inset);
      if(b-a<3)continue;
      const h=(Math.imul(x+61,109)^Math.imul(y,73))>>>0;
      const color=stoneMix(shadow,repaired?0x62584e:0x4c443f,.18+(h%5)*.043);
      g.fillStyle(color,.84).fillRect(a,y+2,b-a,11)
        .fillStyle(ink,.55).fillRect(a,y+12,b-a,1);
      const n=a+((h>>>5)%Math.max(1,b-a-2));
      g.fillStyle(0x8c7661,repaired?.20:.13).fillRect(n,y+3+h%5,Math.min(b-n,3),1);
    }
    g.fillStyle(ink,.43).fillRect(left+inset,y,Math.min(4,w-2*inset),14);
  }
  g.fillStyle(ink,.54).fillRect(left,floor-4,w,4);
}
