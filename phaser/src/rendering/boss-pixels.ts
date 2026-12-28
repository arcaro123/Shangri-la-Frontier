import type {BossMesh} from '../animations/boss-rig';

/** Sample each destination pixel once from the native atlas, by its centre.
 * The two triangles of each square share the same vertices and edge rule:
 * no anti-aliased clip masks, overdraw fringes, nor omitted triangles. */
export function paintBossPixels(source:Uint8ClampedArray,sw:number,sh:number,
  target:Uint8ClampedArray,tw:number,pad:number,{grid,posed}:BossMesh,footprint?:Int16Array){
  target.fill(0);footprint?.fill(-1);
  const th=target.length/(tw*4);
  let edge=-1;
  for(const [ia,ib,ic] of grid.faces){
    const [[ax,ay],[bx,by],[cx,cy]]=[grid.points[ia],grid.points[ib],grid.points[ic]];
    const [[x,y],[qx,qy],[rx,ry]]=[posed[ia],posed[ib],posed[ic]];
    const ux=qx-x,uy=qy-y,vx=rx-x,vy=ry-y,det=ux*vy-uy*vx;
    // The deformation limit keeps the determinant positive, even on the
    // extreme poses. This division does not need a triangle-dropping path.
    const inv=1/det;
    const minX=Math.max(0,Math.floor(pad+Math.min(x,qx,rx)));
    const minY=Math.max(0,Math.floor(pad+Math.min(y,qy,ry)));
    const maxX=Math.min(tw,Math.ceil(pad+Math.max(x,qx,rx)));
    const maxY=Math.min(th,Math.ceil(pad+Math.max(y,qy,ry)));
    for(let i=minY;i<maxY;i++){
      const py=i+.5-pad-y;
      for(let j=minX;j<maxX;j++){
        const px=j+.5-pad-x,u=(px*vy-py*vx)*inv,v=(ux*py-uy*px)*inv;
        if(u< -1e-8||v< -1e-8||u+v>1+1e-8)continue;
        const sx=Math.max(0,Math.min(sw-1,Math.floor(ax+u*(bx-ax)+v*(cx-ax)+1e-8)));
        const sy=Math.max(0,Math.min(sh-1,Math.floor(ay+u*(by-ay)+v*(cy-ay)+1e-8)));
        const from=(sy*sw+sx)*4,to=(i*tw+j)*4,a=source[from+3];
        if(a===0)continue;
        target[to]=source[from];target[to+1]=source[from+1];target[to+2]=source[from+2];target[to+3]=a;
        if(a>16){
          if(i>edge)edge=i;
          if(footprint&&i>footprint[j])footprint[j]=i;
        }
      }
    }
  }
  return edge;
}
