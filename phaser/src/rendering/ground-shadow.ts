import type {MovingSurface,Tiles} from '../physics/tiles';

const HEIGHT=208;
export type GroundShadow=Readonly<{y:number;alpha:number;scale:number}>;
/** A shadow belongs to the surface underneath a body, not its feet in midair.
 * Search only a short column, including visible live arena platforms. */
export function groundShadow(tiles:Pick<Tiles,'tile'|'size'>,x:number,feet:number,grounded:boolean,
  decks:readonly MovingSurface[]=[]):GroundShadow|undefined{
  if(grounded)return {y:feet-1,alpha:1,scale:1};
  const t=tiles.size,col=Math.floor(x/t);
  let surface=Infinity;
  for(let row=Math.ceil((feet-.015)/t);row*t-feet<=HEIGHT;row++){
    const c=tiles.tile(col,row);
    if(c==='#'||c==='='){surface=row*t;break}
  }
  for(const d of decks)if(x>=d.left&&x<=d.right&&d.y>=feet-.015&&d.y-feet<=HEIGHT)surface=Math.min(surface,d.y);
  if(!Number.isFinite(surface))return;
  const height=Math.max(0,surface-feet),q=height/HEIGHT;
  return {y:surface-1,alpha:(1-q)**1.5,scale:1-.32*q};
}
