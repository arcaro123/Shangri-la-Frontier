import type {Director} from '../bosses/director';
import {bossCastRelease,type BossKind,type Deltas} from './boss-frames';

export type XY=[number,number];
type Anchor=[x:number,y:number,rx:number,ry:number];
const anatomy:Record<BossKind,Partial<Record<keyof Deltas,Anchor>>>={
  dragon:{head:[110,63,20,19],jaw:[122,72,16,8],neck:[101,58,14,18],chest:[79,73,25,24],shoulder:[87,79,20,16],rearShoulder:[44,81,18,14],rearPaw:[57,99,15,16],
    wing:[47,32,28,21],tip:[16,37,22,18],tail:[15,77,13,16],tailTip:[23,97,20,14],
    hip:[60,79,20,14],front:[110,95,21,17],back:[39,95,16,11]},
  king:{crown:[90,52,15,17],claw:[105,77,15,11],elbow:[89,70,12,17],
    staff:[32,36,13,30],staffHand:[37,69,20,12],cape:[45,93,26,20],capeTip:[24,112,20,20],
    leg:[51,120,14,20],knee:[89,104,16,21]},
};
/** Deform specific hand-placed anatomical regions, like a small sprite rig.
 * The torso and feet outside those weights retain their original pixels.
 * The source atlas remains unchanged; only the held output cel is uploaded. */
export function jointWarp(kind:BossKind,deltas:Deltas,x:number,y:number):XY{
  let dx=0,dy=0,weights=0;
  for(const name of Object.keys(deltas) as (keyof Deltas)[]){
    const j=anatomy[kind][name],d=deltas[name];
    if(!j||!d)continue;
    const r=Math.hypot((x-j[0])/j[2],(y-j[1])/j[3]);
    if(r>1.65)continue;
    const w=Math.pow(1-r/1.65,1.3);
    dx+=d[0]*w;dy+=d[1]*w;weights+=w;
  }
  const cap=Math.max(1,weights);
  return [x+dx/cap,y+dy/cap];
}

export const bossArt={
  dragon:{width:144,height:120,ox:72,oy:109,sx:230/144,sy:192/120},
  king:{width:144,height:144,ox:72,oy:144*.47,sx:208/144,sy:208/144},
};
export const bossSockets={mouth:[123,68],hand:[113,78],paw:[113,96],farPaw:[59,97]} as const;
export type BossSocket=keyof typeof bossSockets;

const STEP=12;
type Triangle=readonly [number,number,number];
type Geometry={points:XY[];faces:Triangle[];columns:number};
const geometry=(height:number):Geometry=>{
  const columns=bossArt.king.width/STEP+1,rows=height/STEP+1;
  const points=Array.from({length:rows*columns},(_,i):XY=>[i%columns*STEP,Math.floor(i/columns)*STEP]);
  const faces:Triangle[]=[];
  for(let y=0;y<rows-1;y++)for(let x=0;x<columns-1;x++){
    const i=y*columns+x;
    faces.push([i,i+1,i+columns],[i+1,i+columns+1,i+columns]);
  }
  return {points,faces,columns};
};
const grids={dragon:geometry(120),king:geometry(144)};
export function bossMesh(kind:BossKind,deltas:Deltas,tilt:number){
  const grid=grids[kind],{points,faces}=grid;
  const delta=points.map(([x,y]):XY=>{
    const [u,v]=jointWarp(kind,deltas,x,y);
    return [u-x,v-y];
  });
  // Bound the local shear/strain from the animated expression. The scale of
  // the WHOLE limb never collapses, and a triangle can never turn inside out.
  let strain=0;
  for(let i=0;i<faces.length;i++){
    const [a,b,c]=faces[i].map(index=>delta[index]);
    const v=i%2===0?[b[0]-a[0],b[1]-a[1],c[0]-a[0],c[1]-a[1]]:
      [b[0]-c[0],b[1]-c[1],b[0]-a[0],b[1]-a[1]];
    strain=Math.max(strain,Math.hypot(...v)/STEP);
  }
  const strength=Math.min(1,(kind==='king'?.34:.40)/Math.max(strain,1e-8));
  const pivot=kind==='dragon'?[67,83]:[73,81];
  const r=tilt*Math.PI/180,c=Math.cos(r),sn=Math.sin(r);
  const posed=points.map(([x,y],i):XY=>{
    const u=x+strength*delta[i][0]-pivot[0],v=y+strength*delta[i][1]-pivot[1];
    return [pivot[0]+u*c-v*sn,pivot[1]+u*sn+v*c];
  });
  return {grid,posed,strength};
}
export type BossMesh=ReturnType<typeof bossMesh>;

/** Use the exact same triangle interpolation for art sockets as for the sprite. */
export function localSocket(kind:BossKind,mesh:BossMesh,name:BossSocket):XY{
  const [x,y]=bossSockets[name],art=bossArt[kind];
  const {columns}=mesh.grid;
  const col=Math.floor(x/STEP),row=Math.floor(y/STEP);
  const u=x/STEP-col,v=y/STEP-row,i=row*columns+col;
  const [a,b,c,d]=[i,i+1,i+columns,i+columns+1].map(n=>mesh.posed[n]);
  const at=(k:0|1)=>u+v<=1?a[k]*(1-u-v)+b[k]*u+c[k]*v:b[k]*(1-v)+c[k]*(1-u)+d[k]*(u+v-1);
  return [(at(0)-art.ox)*art.sx,(at(1)-art.oy)*art.sy];
}
/** Prevent the lowest opaque row (not the transparent nominal sprite box) from penetrating the arena. */
export function bossContactY(bodyY:number,floor:number,opaqueBottom:number,plant:boolean){
  return plant?floor-opaqueBottom:Math.min(bodyY,floor-opaqueBottom);
}
export function bossReleaseWorld(b:Director):XY|undefined{
  const {e}=b,kind=e.spec.sheet;
  if(kind!=='dragon'&&kind!=='king')return;
  const release=bossCastRelease(kind,b.action,b.motion);
  if(!release)return;
  const [dx,dy]=localSocket(kind,bossMesh(kind,release.pose,0),release.socket);
  const anchor=kind==='king'?
    bossContactY(e.cy,b.floor,96,false):
    bossContactY(e.y+e.h+1,b.floor,-3.2,e.ground);
  const x=e.cx+e.face*dx,y=anchor+dy;
  // Do not spawn inside terrain when a muzzle projects through an arena wall.
  for(let i=0;i<8;i++){
    const t=i/8,px=x+(e.cx-x)*t,py=y+(e.cy-y)*t;
    if(!b.a.tiles.solid(px,py))return [px,py];
  }
  return [e.cx,e.cy];
}
