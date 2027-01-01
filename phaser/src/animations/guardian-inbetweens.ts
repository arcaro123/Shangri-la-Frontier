import {guardianLimbOffset,type GuardianArticulation} from './guardian-articulation';
import type {BossMesh,XY} from './boss-rig';
import type {GuardFamily} from './guardian-performance';

const CELL=128,STEP=16,N=1+CELL/STEP;
const points=Array.from({length:N*N},(_,i):XY=>[i%N*STEP,Math.floor(i/N)*STEP]);
const faces:Array<readonly [number,number,number]>=[];
for(let y=0;y<N-1;y++)for(let x=0;x<N-1;x++){
  const i=y*N+x;faces.push([i,i+1,i+N],[i+1,i+N+1,i+N]);
}
const grid={points,faces,columns:N};
const clamp=(v:number,lo:number,hi:number)=>Math.max(lo,Math.min(hi,v));

/** Find short local vectors between the two neighboring original drawings.
 * A stencil pays for missed opaque pixels and palette distance, rather than
 * folding near-by transparent areas over a silhouette. Nothing is blended:
 * the source always supplies one original pixel for an output pixel. */
export function guardianRegistration(a:Uint8ClampedArray,b:Uint8ClampedArray):XY[]{
  const read=(x:number,y:number)=>x>=0&&y>=0&&x<CELL&&y<CELL?(y*CELL+x)*4:-4;
  return points.map(([x,y])=>{
    let best=Infinity,move:XY=[0,0];
    const samples:Array<readonly [number,number,number]>=[];
    let solid=0;
    for(let j=-8;j<=8;j+=4)for(let i=-8;i<=8;i+=4){
      const vx=x+i,vy=y+j,z=read(vx,vy);
      if((a[z+3]??0)>80)solid++;
      samples.push([vx,vy,z]);
    }
    if(solid<2)return move;
    for(let dy=-6;dy<=6;dy+=2)for(let dx=-6;dx<=6;dx+=2){
      let cost=(dx*dx+dy*dy)*2.6;
      for(const [vx,vy,u] of samples){
        const v=read(vx+dx,vy+dy),oa=(a[u+3]??0)>80,ob=(b[v+3]??0)>80;
        if(oa!==ob)cost+=205;
        else if(oa)cost+=Math.min(180,(Math.abs(a[u]-b[v])+Math.abs(a[u+1]-b[v+1])+Math.abs(a[u+2]-b[v+2]))*.71);
        if(cost>=best)break;
      }
      if(cost<best){best=cost;move=[dx*.5,dy*.5];}
    }
    return move;
  });
}

export type GuardianAirPose=Readonly<{stage:'coil'|'rise'|'apex'|'fall'|'land'|'glide';power:number}>;
/** Existing flight and impact events, never a new jump request. In particular
 * the spectral guardians remain airborne and the spider pounce compositor
 * has priority over this score. */
export function guardianAirPose(ground:boolean,flying:boolean,vy:number,tele:number,tell:number,
  action:string|null,landAge:number):GuardianAirPose|undefined{
  const hop=action==='leap'||action==='slam'||action==='pounce';
  if(flying)return action==='dash'&&!ground&&Math.abs(vy)>40?{stage:'glide',power:clamp(Math.abs(vy)/380,0,1)}:undefined;
  if(ground&&landAge>=0&&landAge<.20)return {stage:'land',power:1-landAge/.20};
  if(ground){
    const power=clamp(1-tele/Math.max(.01,tele,tell),0,1);
    return hop&&tele>0&&power>.15?{stage:'coil',power}:undefined;
  }
  if(vy<-115)return {stage:'rise',power:clamp(-vy/480,.24,1)};
  if(vy>115)return {stage:'fall',power:clamp(vy/450,.24,1)};
  return {stage:'apex',power:1-Math.abs(vy)/230};
}

const lift:Record<GuardFamily,number>={
  ogre:1.04,golem:.74,spider:.75,ghost:.90,knight:1.19,mage:.88,dragon:1,king:1,
};
export function guardianBetweenMesh(registered:readonly XY[]|undefined,family:GuardFamily,
  air?:GuardianAirPose,acting?:GuardianArticulation,sole?:number):BossMesh{
  const {stage,power=0}=air??{},strength=power*lift[family];
  const posed=points.map(([x,y],i):XY=>{
    let [dx,dy]=registered?.[i]??[0,0];
    // Plant the sole and make the chest, arm/head and knee travel
    // different distances. Lower pixels are lifted only out of contact.
    const upper=clamp(1-Math.abs(y-51)/65,0,1),foot=clamp((y-70)/50,0,1);
    const near=clamp((x-38)/61,0,1),far=clamp((92-x)/55,0,1);
    switch(stage){
      case 'coil':dx-=upper*3.1*strength;dy+=upper*3.9*strength;break;
      case 'rise':dx+=(upper*1.7+foot*(near-far)*3.1)*strength;dy+=(-upper*2.9-foot*2.0)*strength;break;
      case 'apex':dx+=(foot*(near-far)*3.4)*strength;dy+=(upper*.8-foot*3.4)*strength;break;
      case 'fall':dx+=(upper*near*3+foot*(far-near)*1.8)*strength;dy+=(upper*1.4+foot*2.6)*strength;break;
      case 'land':dx+=upper*near*2.3*strength;dy+=upper*5.2*strength;break;
      case 'glide':dx+=(upper*1.8-foot*3.25)*strength;dy+=foot*3.4*strength;break;
    }
    if(acting){
      const offset=guardianLimbOffset(acting,x,y);
      dx+=offset[0];dy+=offset[1];
    }
    // Fade down to zero two rows above the opaque sole. Registration
    // and articulation must not pull the support foot in a stationary attack.
    if(acting&&sole!==undefined){
      const plant=clamp((sole-y)/29,0,1);
      const weight=plant*plant*(3-2*plant);
      dx*=weight;dy*=weight;
    }
    // A ≤4.8 px radial bound perturbates each 16 px right triangle
    // by less than its short edge (sqrt(2)*9.6 < 16).
    const cap=Math.min(1,4.8/Math.max(.001,Math.hypot(dx,dy)));
    return [x+dx*cap,y+dy*cap];
  });
  return {grid,posed,strength:1};
}
