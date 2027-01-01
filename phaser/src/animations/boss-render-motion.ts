import type {XY} from './boss-rig';

export function rotateBossPoint([x,y]:XY,face:number,angle:number):XY{
  const a=angle*Math.PI/180,c=Math.cos(a),s=Math.sin(a),u=face<0?-x:x;
  return [u*c-y*s,u*s+y*c];
}

/** Pixel-column endpoints suffice: for this small tilt cos(theta) stays
 * positive, so each column's lowest corner is the only one that can touch. */
export function rotatedBossFoot(columns:readonly XY[],edge:number,face:number,angle:number,halfPixel:number){
  if(angle===0||!columns.length)return edge;
  const a=angle*Math.PI/180,c=Math.cos(a),s=Math.sin(a)*(face<0?-1:1);
  let bottom=-Infinity;
  for(const [x,y] of columns)bottom=Math.max(bottom,x*s+y*c);
  return bottom+Math.abs(s)*halfPixel;
}
