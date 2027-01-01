import type {BossMesh,XY} from './boss-rig';

export type RestGesture={study:number;reach:number;recoil:number};
const clamp=(v:number)=>Math.max(0,Math.min(1,v));
const ease=(v:number)=>{const u=clamp(v);return u*u*(3-2*u)};
const step=8;
export const restArtSize=[176,80] as const;
export type RestMarkers={head:XY;elbow:XY;hand:XY};
export const kingRestAnatomy:RestMarkers={head:[136,55],elbow:[143,66],hand:[163,64]};
const columns=restArtSize[0]/step+1,rows=restArtSize[1]/step+1;
const points=Array.from({length:rows*columns},(_,i):XY=>[i%columns*step,Math.floor(i/columns)*step]);
const faces:BossMesh['grid']['faces']=[];
for(let y=0;y<rows-1;y++)for(let x=0;x<columns-1;x++){
  const i=y*columns+x;
  faces.push([i,i+1,i+columns],[i+1,i+columns+1,i+columns]);
}
const grid={points,faces,columns};

/** An authored grounded cel, not the live torso spun or flattened. The neck
 * and the hinged forearm move independently; the hips and boots never move. */
export function restMesh(m:RestMarkers,g:RestGesture,reduced=false):BossMesh{
  const {head,elbow,hand}=m;
  const amplitude=reduced?.55:1;
  const raise=Math.max(0,.84*g.reach-.24*g.recoil);
  const c=Math.cos(raise),s=Math.sin(raise);
  const length=Math.max(1,Math.hypot(hand[0]-elbow[0],hand[1]-elbow[1]));
  const ux=(hand[0]-elbow[0])/length,uy=(hand[1]-elbow[1])/length;
  const raw=points.map(([x,y]):XY=>{
    const dx=x-elbow[0],dy=y-elbow[1];
    const along=dx*ux+dy*uy,lateral=-dx*uy+dy*ux;
    const arm=ease(along/Math.max(10,length*.77))*
      (1-ease((Math.abs(lateral)-8)/15))*(1-ease((along-length-8)/18));
    const hd=1-ease((Math.hypot((x-head[0])/1.08,y-head[1])-7)/18);
    // Opposite rotations cannot fight for the same pixels where the wrist
    // passes the cheek. The true ground row (and supporting elbow) are fixed.
    const headLift=hd*(1-arm*.86)*g.study*ease((Math.hypot(dx,dy)-4)/11);
    return [arm*(dx*c+dy*s-dx)+headLift*1.6,arm*(-dx*s+dy*c-dy)-headLift*4.2];
  });
  // Stop tight triangles from folding under a strong recoil.
  let strain=0;
  for(let i=0;i<faces.length;i++){
    const [a,b,c]=faces[i].map(index=>raw[index]);
    const v=i%2===0?[b[0]-a[0],b[1]-a[1],c[0]-a[0],c[1]-a[1]]:
      [b[0]-c[0],b[1]-c[1],b[0]-a[0],b[1]-a[1]];
    strain=Math.max(strain,Math.hypot(...v)/step);
  }
  const strength=Math.min(1,.69/Math.max(strain,1e-8))*amplitude;
  return {grid,posed:points.map(([x,y],i):XY=>[x+raw[i][0]*strength,y+raw[i][1]*strength]),strength};
}
export function restSocket(mesh:BossMesh,[x,y]:XY):XY{
  const col=Math.floor(x/step),row=Math.floor(y/step),i=row*columns+col;
  const u=x/step-col,v=y/step-row;
  const [a,b,c,d]=[i,i+1,i+columns,i+columns+1].map(n=>mesh.posed[n]);
  return [0,1].map(k=>u+v<=1?a[k]*(1-u-v)+b[k]*u+c[k]*v:b[k]*(1-v)+c[k]*(1-u)+d[k]*(u+v-1)) as XY;
}
