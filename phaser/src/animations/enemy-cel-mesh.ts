import {clamp} from '../core/types';
import type {BossMesh,XY} from './boss-rig';
import type {EnemyJump} from './enemy-jump';

export const enemyCellSide=128;
export const enemyCelPad=10;
const STEP=16,S=enemyCellSide,n=S/STEP+1;
const points=Array.from({length:n*n},(_,i):XY=>[i%n*STEP,Math.floor(i/n)*STEP]);
const faces:[number,number,number][]=[];
for(let y=0;y<n-1;y++)for(let x=0;x<n-1;x++){
  const i=x+y*n;faces.push([i,i+1,i+n],[i+1,i+n+1,i+n]);
}
const grid={points,faces,columns:n};

const lim=(x:number,k:number)=>clamp(x,-k,k);
const mix=(x:number,y:number,t:number)=>x+(y-x)*t;
type Band={mid:number;span:number;count:number;light:number};
type Shape={top:number;bottom:number;bands:Band[]};
export function enemySilhouette(pixels:Uint8ClampedArray):Shape{
  let top=S,bottom=-1;
  const bands:Band[]=[];
  for(let i=0;i<n;i++){
    const frequencies=new Uint16Array(S);
    let count=0,lightX=0,totalLight=0;
    for(let y=Math.max(0,i*STEP-8);y<Math.min(S,i*STEP+8);y++)for(let x=0;x<S;x++){
      const at=(y*S+x)*4;
      if(pixels[at+3]<=32)continue;
      frequencies[x]++;count++;top=Math.min(top,y);bottom=Math.max(bottom,y);
      const light=Math.max(0,(pixels[at]+2*pixels[at+1]+pixels[at+2])/4-40);
      lightX+=light*x;totalLight+=light;
    }
    let start=0,end=S-1,l=0,r=0;
    // Ignore sparse points left by a blade or an isolated sparkle.
    while(start<S-1&&(l+=frequencies[start])<count*.06)start++;
    while(end>0&&(r+=frequencies[end])<count*.06)end--;
    bands.push({mid:(start+end)/2,span:Math.max(14,end-start),count,light:totalLight?lightX/totalLight:(start+end)/2});
  }
  return {top,bottom,bands};
}

export function enemyBlendMesh(a:Shape,b:Shape):BossMesh{
  const valid=a.bottom>a.top&&b.bottom>b.top;
  const posed=points.map(([x,y]):XY=>{
    if(!valid)return [x,y];
    const row=y/STEP,p=a.bands[row],q=b.bands[row];
    const dx=p.count>=12&&q.count>=12?lim((q.mid-p.mid)*.40+(q.light-p.light)*.16,5)
      +lim((q.span/p.span-1)*(x-p.mid)*.32,2):0;
    const dy=mix(lim((b.top-a.top)*.42,5),lim((b.bottom-a.bottom)*.42,3),
      clamp((y-a.top)/Math.max(1,a.bottom-a.top),0,1));
    return [x+dx,y+dy];
  });
  return {grid,posed,strength:1};
}

const jumpProfiles={
  light:{fold:5.7,reach:3.1,tilt:1.75,landing:4.7},
  armored:{fold:4.1,reach:2.1,tilt:1.3,landing:5.4},
  spider:{fold:5.2,reach:3.5,tilt:.9,landing:5.3},
  slime:{fold:3.4,reach:.8,tilt:.3,landing:5.5},
  ogre:{fold:4.6,reach:2.7,tilt:1.8,landing:3.1},
};
const tuck=[-.16,.64,1,.65,.16,.15,.06],bias=[-.9,1,.26,.45,.7,.5,.25];
/** Seven authored leg/torso shapes across take-off, apex, extension and
 * contact. Transform the lower body independently of the original weapon
 * or telegraph silhouette; landing squash rises from the planted foot. */
export function enemyJumpMesh(j:EnemyJump,a:Shape,ax:number):BossMesh{
  const p=jumpProfiles[j.style],h=Math.max(24,a.bottom-a.top),lower=a.top+h*.40;
  const posed=points.map(([x,y]):XY=>{
    const foot=clamp((y-lower)/Math.max(20,a.bottom-lower),0,1);
    const chest=clamp((a.bottom-y)/h,0,1);
    const side=clamp((x-ax)/22,-1,1);
    const landing=j.cel>=5;
    const squash=landing?chest*p.landing*(j.cel===5?1:.45):0;
    const pinch=j.style==='slime'?side*1.35:side*2.7;
    const dx=landing?side*chest*(j.cel===5?2.15:1):p.tilt*bias[j.cel]*chest+
       (p.reach*bias[j.cel]-pinch*Math.max(0,tuck[j.cel]))*foot;
    const dy=landing?squash:-foot*p.fold*tuck[j.cel]+(j.style==='slime'?chest*tuck[j.cel]*-.9:0);
    return [x+dx,y+dy];
  });
  return {grid,posed,strength:1};
}

/** Is an output materially different from the source with its atlas offset?
 * If not, there was no movement to bridge. Keep the original instead of
 * uploading and holding a duplicate cell. Transparent pixel RGB is ignored. */
export function novelEnemyCel(output:Uint8ClampedArray,source:Uint8ClampedArray):boolean{
  const P=enemyCelPad,D=S+P*2;
  for(let y=0;y<D;y++)for(let x=0;x<D;x++){
    const o=(y*D+x)*4,covered=x>=P&&y>=P&&x<P+S&&y<P+S;
    const i=((y-P)*S+x-P)*4;
    const alpha=covered?source[i+3]:0;
    if(output[o+3]!==alpha)return true;
    if(alpha>0&&(output[o]!==source[i]||output[o+1]!==source[i+1]||output[o+2]!==source[i+2]))return true;
  }
  return false;
}
