/** Looping, precomputed pixel field for the orb. The simulation owns its
 * radius and trajectory; wisps are purely art and never cause a hit. */
export const orb={width:132,height:88,cx:89,cy:44,radius:34,frames:12} as const;
const tau=Math.PI*2;
const clamp=(v:number)=>Math.max(0,Math.min(1,v));
const lerp=(a:number,b:number,q:number)=>a+(b-a)*q;
function lattice(x:number,y:number){
  let n=Math.imul(x,0x1e35a7bd)^Math.imul(y,0x53a9b4fb);
  n=Math.imul(n^(n>>>16),0x7feb352d);
  return ((n^(n>>>15))>>>8)/16777216;
}
function noise(x:number,y:number){
  const u=Math.floor(x),v=Math.floor(y),p=x-u,q=y-v;
  const s=p*p*(3-2*p),t=q*q*(3-2*q);
  return lerp(lerp(lattice(u,v),lattice(u+1,v),s),lerp(lattice(u,v+1),lattice(u+1,v+1),s),t);
}
const ramps=[
  [56,10,15],[112,17,17],[180,36,13],[230,63,12],[252,104,11],
  [255,147,16],[255,186,26],[255,216,52],[255,239,113],[255,250,169],
] as const;

export function writeOrbFrame(pixels:Uint8ClampedArray,frame:number){
  const {width,height,cx,cy,radius,frames}=orb;
  const phase=frame*tau/frames,c=Math.cos(phase),s=Math.sin(phase);
  for(let j=0;j<height;j++)for(let i=0;i<width;i++){
    const x=(i+.5-cx)/radius,y=(j+.5-cy)/radius;
    const r=Math.hypot(x,y),n=noise(13+x*5.5+c*.6,14+y*7.9+s*.7);
    const rim=(n-.51)*.115+Math.sin(y*17+x*8+phase)*.023;
    const core=clamp((1.015+rim-r)*17);
    const rear=clamp((-x-.33)/2.30);
    let stream=0;
    // The tongues emerge inside the body, fold outward, split and taper.
    // Shapes are different sizes, not equally spaced motion lines.
    if(x<-.30)for(let k=0;k<4;k++){
      const anchor=[-.64,-.25,.18,.61][k];
      const length=[.73,.98,.86,.61][k];
      const q=rear/length;if(q>=1)continue;
      const bend=[-.18,.13,-.11,.25][k]*q;
      const wave=(.04+q*.12)*Math.sin(phase+k*2.7+x*5.1)+(.05+q*.06)*(n-.5);
      const w=(.39-.14*q)*(1-q*.91);
      const sep=Math.abs(y-(anchor+bend+wave));
      stream=Math.max(stream,clamp((1-sep/w)*2.1)*(1-q*.68));
    }
    const alpha=clamp(Math.max(core,stream*(.74+.26*n)));
    const o=(j*width+i)*4;
    if(alpha<=.005){pixels[o+3]=0;continue}
    const angle=Math.atan2(y,x);
    const warpedX=x+(noise(2.6*x+8+c,3.8*y+5+s)-.5)*.51;
    const warpedY=y+(noise(3*x-5+s,4.7*y+7-c)-.5)*.59;
    const u=noise(warpedX*3.25+15+c*.57,warpedY*6.8+13+s*.57);
    const v=noise(warpedX*8.6+6-c*.53,warpedY*17.4+5+s*.65);
    const fiber=n*.44+v*.56;
    const curl=Math.sin(warpedY*15.3+angle*1.35+warpedX*5.6+u*5.6+phase);
    const edge=clamp(1-Math.abs(r-.865)/.26)*clamp(.65+x*.64);
    const fork=clamp((.55-u)*1.86+curl*.24);
    const fissure=clamp((u-.56)*1.9+(v-.55)*.34)*(1-edge*.76);
    const heat=core>.02
      ?.23+fork*.52+fiber*.26+edge*.35-fissure*.29-(1-core)*.15
      :.11+stream*.43+n*.22+curl*.15+v*.14-rear*.21;
    const sample=clamp(heat)*(ramps.length-1);
    const index=Math.min(ramps.length-2,Math.floor(sample)),q=sample-index;
    for(let k=0;k<3;k++)pixels[o+k]=lerp(ramps[index][k],ramps[index+1][k],q);
    pixels[o+3]=Math.round(alpha*255);
  }
}
