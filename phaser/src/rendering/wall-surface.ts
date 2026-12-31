import type Phaser from 'phaser';
import {terrainColors,type Palette} from './terrain-colors';
import {paintSupplyRecess,supplyRecess} from './supply-recess';

export const COURSE=12;
export const BED=7;
const mod=(n:number,d:number)=>((n%d)+d)%d;
const hash=(x:number,y:number)=>(Math.imul(x+971,73856093)^Math.imul(y+347,19349663))>>>0;

/** One running bond, independent of tile, bay, room motif or camera position. */
export function mortarAt(x:number,y:number):'bed'|'lip'|'joint'|null{
  const d=mod(y-BED,COURSE);
  if(d===0)return 'bed';
  if(d===1)return 'lip';
  if(mod(x+mod(Math.floor((y-BED)/COURSE),2)*13,26)===0)return 'joint';
  return null;
}

type G=Phaser.GameObjects.Graphics;
export function wallCourses(g:G,p:Palette,left:number,top:number,w:number,h:number,alpha=1){
  const right=left+w,bottom=top+h;
  for(let y=BED+Math.floor((top-BED)/COURSE)*COURSE;y<bottom;y+=COURSE){
    if(y>=top)g.fillStyle(p.shade,.51*alpha).fillRect(left,y,w,1);
    if(y+1>=top&&y+1<bottom)g.fillStyle(p.edge,.29*alpha).fillRect(left,y+1,w,1);
    const start=Math.max(y+2,top),end=Math.min(y+COURSE,bottom);
    if(start>=end)continue;
    const shift=mod(Math.floor((y-BED)/COURSE),2)*13;
    for(let x=left+mod(-left-shift,26);x<right;x+=26)
      g.fillStyle(p.shade,.47*alpha).fillRect(x,start,1,end-start);
  }
}

// The architectural sprite rim never determines the silhouette of a
// natural opening. Different materials break along different profiles.
const cuts:Record<string,readonly [number,number][]> = {
  coves:[[.32,.81],[.22,.78],[.15,.85],[.07,.89],[.17,.92],[.10,.81],[.11,.84],[.19,.82]],
  panta:[[.27,.79],[.23,.70],[.14,.79],[.24,.89],[.14,.86],[.09,.90],[.17,.81],[.20,.85]],
  gel:[[.39,.79],[.24,.86],[.17,.79],[.27,.86],[.23,.94],[.13,.91],[.08,.82],[.12,.78]],
  cristall:[[.33,.74],[.23,.82],[.10,.89],[.15,.85],[.20,.91],[.10,.93],[.07,.84],[.17,.83]],
};
export function naturalRelicInside(theme:string,x:number,y:number,w:number,h:number){
  const cut=cuts[theme];if(!cut)return true;
  const u=x/w,v=y/h,i=Math.floor(v*(cut.length-1)),p=v*(cut.length-1)-i;
  const [a,b]=cut[i],[c,d]=cut[Math.min(i+1,cut.length-1)];
  const aa=Math.round((a+(c-a)*p)*w/2)*2/w,bb=Math.round((b+(d-b)*p)*w/2)*2/w;
  const roof=(theme==='panta'?.14:.10)+Math.abs(u-.43)*.23+(u>.62?.065:0);
  const foot=.026+(u<.22?.06:0)+(u>.72?.06:0);
  return u>=aa&&u<bb&&v>=roof&&v<1-foot;
}

/** Re-mount the painted interior of an atlas relic in the local wall
 * material. The baked purple/orange frame never shows through the cut.
 * Only the edge is rematerialised; the actual stained glass/relief stays. */
export function mountRelic(data:Uint8ClampedArray,w:number,h:number,theme:string,x0:number,y0:number){
  const p=terrainColors(theme),stone=['fortalesa','tron','cripta'].includes(theme);
  const d=new Uint8Array(w*h),limit=12,natural=!!cuts[theme];
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const i=y*w+x;
    if(!naturalRelicInside(theme,x,y,w,h))data[i*4+3]=0;
    d[i]=data[i*4+3]<96||x===0||x===w-1||y===0||y===h-1?0:limit;
    if(d[i])d[i]=Math.min(d[i],d[i-1]+1,d[i-w]+1);
  }
  for(let y=h-2;y>0;y--)for(let x=w-2;x>0;x--){
    const i=y*w+x;d[i]=Math.min(d[i],d[i+1]+1,d[i+w]+1);
  }
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const i=y*w+x,j=i*4,edge=d[i],n=hash(x,y);
    if(data[j+3]===0)continue;
    if(natural&&edge){
      // Interior colour is seen through depth, not painted on the front
      // face. Keep the cyan/blue accents but let the surrounding stone win.
      const tone=theme==='panta'?.30:.20;
      for(let k=0;k<3;k++){
        const channel=(p.shade>>>((2-k)*8))&255;
        data[j+k]=Math.round(data[j+k]*(1-tone)+channel*tone);
      }
    }
    if(edge>(natural?8:11))continue;
    if(!edge){data[j+3]=0;continue;}
    const join=stone?mortarAt(x+x0,y+y0):null;
    const broken=edge<=2&&(n%7<3);
    const color=join==='bed'||join==='joint'?p.shade:
      edge<=3?(join==='lip'?p.edge:p.face):
      edge<=5?(!natural&&x<w*.53&&y<h-7?p.edge:p.wall):edge<=7?p.wall:p.shade;
    const blend=Math.min(1,Math.max(0,((natural?9:12)-edge)/4));
    for(let k=0;k<3;k++){
      const channel=(color>>>((2-k)*8))&255;
      data[j+k]=Math.round(data[j+k]*(1-blend)+channel*blend);
    }
    const opacity=edge===1?.37:edge===2?.62:edge===3?.9:1;
    data[j+3]=Math.round(data[j+3]*opacity*(broken?.61:1));
  }
  if(natural){
    // Broken lower ledge binds the mouth of the cut to the same floor.
    // Tint only inside the booked sprite footprint, not nearby dressing.
    const bottom=h-2;
    for(let x=Math.floor(w*.12);x<w*.89;x++){
      const n=hash(Math.floor(x/4),h),thickness=3+(n%7),start=bottom-thickness;
      for(let y=start;y<=bottom;y++){
        const j=(y*w+x)*4;
        const c=y===start?p.edge:y<start+3?p.face:p.shade;
        data[j]=(c>>>16)&255;data[j+1]=(c>>>8)&255;data[j+2]=c&255;
        data[j+3]=y===start?(x%4===0?78:133):y>=bottom-2?170:142;
      }
    }
  }
}

/** The first amber window in El Camí used a flat, nearly white fill.
 * Paint the view through its existing cut, leaving intact the whole stone rim. */
export function sunsetRecess(data:Uint8ClampedArray,w:number,h:number){
  const rgb=(a:number,b:number,q:number)=>[16,8,0].map(sh=>{
    const A=(a>>>sh)&255,B=(b>>>sh)&255;
    return Math.round(A+(B-A)*q);
  });
  const columns=[.61,.66,.72,.69,.76,.69,.67,.56,.58,.65,.62,.56];
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const i=4*(y*w+x),r=data[i],g=data[i+1],b=data[i+2];
    // Warm sky/wash on this sprite only. Never cover its dark rim or sparse
    // broken pixels, and never paint into the surrounding transparent wall.
    if(data[i+3]<120||r<130||r-g<10||g-b<8||r-g>85)continue;
    const u=x/w,v=y/h;
    const band=Math.floor(v*20)/20;
    const ridge1=.49+.074*Math.sin(Math.floor(x/5)*.51)+.12*u;
    const ridge2=columns[Math.min(columns.length-1,Math.floor(u*columns.length))];
    const tooth=(Math.floor(u*10)%4===1?.06:0);
    const near=.81+Math.abs(u-.55)*.17-tooth;
    const color=v>near?rgb(0x44333e,0x513946,band):
      v>ridge2?rgb(0x66505b,0x554451,band):
      v>ridge1?rgb(0x88666b,0x765762,band):
      rgb(0x9d655e,0xc79475,Math.min(1,band*1.6));
    const cloud=v<ridge1&&((y>>1)%7===2)&&Math.cos(u*8+Math.floor(y/3))>.55?3:0;
    for(let k=0;k<3;k++)data[i+k]=color[k]+cloud;
  }
}

export function mountedRelic(scene:Phaser.Scene,theme:string,frame:string,x:number,y:number){
  const source=scene.textures.getFrame('land-'+theme,frame);
  // Running bond repeats at 26×24. Cache the few phases used by tile
  // placements rather than allocating textures when the camera moves.
  const key='vx-wall-'+theme+'-'+frame+'-'+mod(x,26)+'-'+mod(y,24);
  if(scene.textures.exists(key))return key;
  if(!source)return;
  const {cutX,cutY,cutWidth:w,cutHeight:h}=source;
  const tex=scene.textures.createCanvas(key,w,h);
  if(!tex)return;
  const ctx=tex.getContext();
  ctx.drawImage(source.source.image as CanvasImageSource,cutX,cutY,w,h,0,0,w,h);
  const pixels=ctx.getImageData(0,0,w,h);
  if(theme==='tron'&&frame==='relic-0')sunsetRecess(pixels.data,w,h);
  if(supplyRecess(theme,frame))paintSupplyRecess(pixels.data,w,h,theme);
  mountRelic(pixels.data,w,h,theme,x,y);
  ctx.putImageData(pixels,0,0);
  tex.refresh();
  return key;
}
