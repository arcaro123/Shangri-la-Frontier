import {TILE,type Region} from '../world/region';

type Terrain=Pick<Region,'grid'>;
export type Footing={x:number;y:number;half:number;roof:number};
export type ClueStonework={left:Footing;right:Footing;center:Footing;top:number;sill:number};

const tile=(r:Terrain,x:number,y:number)=>r.grid[y]?.[x]??'#';
const columns=(x:number,half:number)=>{
  const left=Math.floor((x-half)/TILE),right=Math.floor((x+half-.001)/TILE);
  return Array.from({length:right-left+1},(_,i)=>left+i);
};

/** A foot rests on one real ledge across its whole width. Neighboring
 * columns may meet another elevation; do not treat the clue's y as a plane. */
export function secretFooting(r:Terrain,x:number,reference:number,half=14,maxDrop=2):Footing|undefined{
  const floor=Math.round(reference/TILE),cols=columns(x,half);
  for(const delta of [0,-1,1,-2,2,3]){
    if(delta>maxDrop)continue;
    const row=floor+delta;
    if(!cols.every(c=>r.grid[row]?.[c]==='#'&&tile(r,c,row-1)==='.'))continue;
    // The highest usable band shared by the whole pedestal footprint.
    let top=row-1;
    while(top>Math.max(0,row-5)&&cols.every(c=>tile(r,c,top-1)==='.'))top--;
    if((row-top)*TILE>=32)return {x,y:row*TILE,half,roof:top*TILE};
  }
}

/** Draw the lintel above the puzzle, but join each jamb to its own
 * support band. A one-tile step no longer leaves a foot in open air. */
export function clueStonework(r:Terrain,x:number,y:number):ClueStonework|undefined{
  const left=secretFooting(r,x-38,y,8),right=secretFooting(r,x+38,y,8),center=secretFooting(r,x,y);
  if(!left||!right||!center)return;
  // The actual ceiling near the center and the higher side of the arch
  // constrain the stone frame. In very low tunnels use the compact altar.
  const top=Math.max(y-92,center.roof+3),sill=Math.max(y-49,left.roof+3,right.roof+3);
  if(sill-top<14||sill+14>Math.min(left.y,right.y))return;
  return {left,right,center,top,sill};
}

export type StoneRect={x:number;y:number;w:number;h:number};
/** Keep ornamental masonry out of solid tiles. Important where the
 * secret path shares space with another corridor's rough roof line. */
export function visibleStone(r:Terrain,x:number,y:number,w:number,h:number):StoneRect[]{
  const out:StoneRect[]=[];
  const low=Math.floor(y/TILE),high=Math.ceil((y+h)/TILE),left=Math.floor(x/TILE),right=Math.ceil((x+w)/TILE);
  for(let row=low;row<high;row++)for(let col=left;col<right;col++){
    if(tile(r,col,row)!=='.')continue;
    const sx=Math.max(x,col*TILE),sy=Math.max(y,row*TILE);
    out.push({x:sx,y:sy,w:Math.min(x+w,(col+1)*TILE)-sx,h:Math.min(y+h,(row+1)*TILE)-sy});
  }
  return out;
}

/** Bereft floor reserved for visual dressing, apart from interaction
 * footprints, trap mouths and reward cradles. Never mounts in the passage
 * mouth or a hall that merely overlaps the secret's bounding rectangle. */
export function secretDressing(r:Region,index:number):Footing[]{
  const s=r.secrets[index];
  if(!s)return [];
  const [col0,row0,w,h]=s.bounds;
  const boxes=s.areas??[s.bounds];
  const candidates:Footing[]=[];
  for(let col=col0;col<col0+w;col++){
    if(Math.abs(col-s.mouth[0])<4)continue;
    const x=(col+.5)*TILE;
    for(let row=row0+2;row<=row0+h;row++){
      if(!boxes.some(([a,b,n,m])=>col>=a&&col<a+n&&row-1>=b&&row-1<b+m))continue;
      const y=row*TILE;
      if(r.objects.some(o=>Math.abs(o.x-x)<(o.id==='clue'?67:47)&&Math.abs(o.y-y)<60)||
         r.lifts.some(l=>Math.abs(l.x-x)<56&&y>=l.high-32&&y<=l.low+32)||
         r.climbs?.some(l=>Math.abs(l.x-x)<56&&y>=l.high-32&&y<=l.low+32))continue;
      const f=secretFooting(r,x,y,10,0);
      if(f?.y===y&&y-f.roof>=64)candidates.push(f);
    }
  }
  // Favor the interior, not the discovery tile; keep a large visual gap.
  candidates.sort((a,b)=>Math.abs(a.x-(s.mouth[0]+.5)*TILE)-Math.abs(b.x-(s.mouth[0]+.5)*TILE)||a.y-b.y);
  const out:Footing[]=[];
  for(const f of candidates){
    if(out.some(a=>Math.abs(a.x-f.x)<106&&Math.abs(a.y-f.y)<68))continue;
    out.push(f);
    if(out.length>=3)break;
  }
  return out;
}
