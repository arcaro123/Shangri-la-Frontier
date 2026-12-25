import {sceneryOverlaps,type SceneryFootprint,type ScenerySpacing} from './scenery-spacing';
import type Phaser from 'phaser';
import {TILE,type BiomeRoom,type Region} from '../world/region';

type Graphics=Phaser.GameObjects.Graphics;
export type Vista={x:number;y:number;w:number;h:number;kind:number;motif:number;ceiling?:number[];visibleDetails?:Set<string>;reliefBays?:Set<number>};
const C=[
  [0x30374c,0x293347,0x1d2b3a,0x766573,0x93a0ab], // limestone and underground sea
  [0x544238,0x453731,0x322722,0x977044,0xc0a276], // mine timbers
  [0x465746,0x35483c,0x283930,0x879359,0xa9a673], // roots and flooded banks
  [0x4c667b,0x395467,0x294654,0x809eaf,0xb6cbd0], // blue ice
  [0x50486b,0x3e395b,0x302b47,0x8292bf,0xa5bed5], // amethyst
  [0x6a4d47,0x533d46,0x392c39,0xb07b5b,0xe1b178], // last red dusk
  [0x68474f,0x51404a,0x352c39,0xb48a72,0xd7b298], // garnet stone and banners
  [0x345763,0x2d4756,0x243b48,0x66918f,0xabba9f], // tidal stone
] as const;
const hash=(n:number,i:number)=>(Math.imul(n+i*17+401,73856093)^Math.imul(i+11,19349663))>>>0;
export function biomeVistas(r:Region):Vista[]{
  if(!C[r.id])return [];
  const out:Vista[]=[];
  const distance=(a:NonNullable<Region['biomeRooms']>[number])=>Math.abs(a.x*TILE+16-r.start[0])+Math.abs(a.y*TILE-r.start[1]);
  for(const a of [...(r.biomeRooms??[])].sort((a,b)=>distance(a)-distance(b))){
    const w=Math.min(a.half*TILE*2-24,510),x=a.x*TILE+16,y=a.y*TILE;
    if(out.some(v=>Math.abs(v.x-x)<w*.75&&Math.abs(v.y-y)<100))continue;
    if(r.exterior&&r.exterior[0]*TILE<x+w/2&&r.exterior[1]*TILE>x-w/2)continue;
    const h=Math.min((a.y-a.top)*TILE-18,r.id===6?215:234);
    if(w<170||h<132)continue;
    const ceiling=r.id!==6?undefined:[12,132,268,388].map(offset=>{
      const tx=Math.floor((x+w*(offset/400-.5))/TILE);
      let ty=a.y-1;
      while(ty>=a.top-4&&r.grid[ty]?.[tx]!=='#')ty--;
      return Math.max(a.top-4,ty+1)*TILE;
    });
    out.push({x,y,w,h,kind:r.id,motif:hash(r.seed,a.index),ceiling});
  }
  return out;
}
export function underVista(b:{left:number;right:number;base:number;top:number},list:readonly Vista[]){
  return list.some(v=>Math.abs(v.y-b.base*TILE)<48&&
    b.left*TILE<v.x+v.w*.44&&b.right*TILE>v.x-v.w*.44&&b.top*TILE<v.y-28);
}

const pierXs=[12,132,268,388];
export function vistaPiers(v:Vista):SceneryFootprint[]{
  if(v.kind!==6)return [];
  return pierXs.map((u,i)=>{
    const x=v.x+v.w*(u/400-.5),half=13*v.w/400;
    return {left:x-half,right:x+half,top:v.ceiling?.[i]??v.y-v.h,bottom:v.y};
  });
}

function detailSlots(v:Vista):{key:string;box:SceneryFootprint}[]{
  const x=(u:number)=>v.x+v.w*(u/400-.5),y=(u:number)=>v.y-v.h+v.h*u/200;
  const slot=(key:string,l:number,u:number,t:number,b:number)=>({
    key,box:{left:x(l)-3,right:x(u)+3,top:y(t)-3,bottom:y(b)+3}
  });
  const result=[];
  // The actual wall remains behind the props. Its individually readable
  // windows and banners must not sit behind a relic or a trap mouth.
  if(v.kind===6){
    for(let i=0;i<3;i++){
      const c=(pierXs[i]+pierXs[i+1])/2,w=i===1?19:13,t=(i===1?20:32)+62;
      result.push(slot('window-'+i,c-w/2-3,c+w/2+3,t,t+37));
    }
    result.push(slot('cloth',254,282,70,133));
  }
  return result;
}
export function spaceVista(v:Vista,spacing:ScenerySpacing,reliefs:readonly SceneryFootprint[]=[]){
  if(v.kind===6){
    const x=(u:number)=>v.x+v.w*(u/400-.5),y=(u:number)=>v.y-v.h+v.h*u/200;
    v.reliefBays=new Set([0,1,2].filter(j=>reliefs.some(r=>sceneryOverlaps(r,{
      left:x(pierXs[j]+10),right:x(pierXs[j+1]-10),top:y(23),bottom:y(198)
    },0))));
  }
  v.visibleDetails=new Set(detailSlots(v).filter(d=>
    ![...v.reliefBays??[]].some(i=>d.key==='window-'+i)&&spacing.addAccent(d.box,1.05)).map(d=>d.key));
}

/** Large room-bound silhouettes sit between world materials and props.
 * Background facets align to the grid; collision tiles mask their edges. */
export function paintVista(g:Graphics,v:Vista){
  const [air,far,near,edge,light]=C[v.kind];
  const s=v.w/400,k=v.h/200,ox=v.x-200*s,oy=v.y-v.h;
  const px=(a:number)=>Math.round((ox+a*s)/2)*2,py=(a:number)=>Math.round((oy+a*k)/2)*2;
  const box=(c:number,x:number,y:number,w:number,h:number,alpha=1)=>g.fillStyle(c,alpha)
    .fillRect(px(x),py(y),Math.max(1,px(x+w)-px(x)),Math.max(1,py(y+h)-py(y)));
  const shape=(c:number,a:number[],alpha=1)=>g.fillStyle(c,alpha).fillPoints(
    Array.from({length:a.length/2},(_,i)=>({x:px(a[i*2]),y:py(a[i*2+1])})),true);
  const slit=(x:number,y:number,w:number,h:number,c:number=light)=>{
    shape(near,[x,y+h,x,y+8,x+4,y,x+w-4,y,x+w,y+8,x+w,y+h]);
    box(c,x+3,y+10,w-6,h-13,.71);
    box(near,x+w/2-1,y+7,2,h-7,.85);
    box(edge,x-3,y+h,w+6,3,.75);
  };
  const tide=(at:number)=>{
    for(let i=0;i<9;i++){
      const n=hash(v.motif,i),x=11+n%288,y=at+i*6;
      box(i%3?air:edge,x,y,22+n%62,i%4?1:2,.47);
      box(near,(x+83)%360,y+3,18+n%17,2,.56);
    }
  };
  // One backing chamber, but a different silhouette for excavation,
  // vegetation, natural rock and successive stone arches.
  const boundaries=[
    [0,188,4,82,42,45,103,19,161,9,254,12,308,27,370,63,400,103,400,194,8,198],
    [5,193,11,45,36,22,363,22,388,47,396,194],
    [0,197,6,79,31,51,46,16,112,22,157,8,268,22,339,39,387,63,399,194],
    [0,194,1,98,36,59,80,40,107,14,141,24,217,18,253,34,302,17,370,61,400,109,400,194],
    [0,191,7,93,61,30,101,17,152,29,184,6,235,19,272,8,333,27,397,87,400,195],
    [6,193,6,55,33,26,93,20,141,9,259,9,310,20,366,24,396,54,396,193],
    [5,195,5,72,23,48,66,33,116,22,167,4,245,4,287,22,337,33,381,49,397,72,397,195],
    [4,193,4,82,29,52,84,38,107,24,164,22,194,36,223,21,284,24,322,37,374,47,395,76,395,195],
  ];
  if(v.kind!==6){
    shape(near,boundaries[v.kind],.42);
    shape(air,boundaries[v.kind].map((p,i)=> i%2?p*.94+9:18+p*.91),.69);
  }
  switch(v.kind){
    case 0:
      shape(far,[12,145,35,111,63,102,90,64,127,81,151,116,173,124,201,97,225,129,262,118,301,72,329,75,371,108,390,142,390,194,12,194]);
      shape(near,[8,184,42,158,92,149,104,121,125,133,148,167,174,175,205,158,219,140,246,150,275,178,327,154,343,135,360,144,391,176,393,194,8,194]);
      shape(edge,[11,84,47,38,91,22,138,20,165,25,121,34,100,83,83,65,57,79,43,125,29,100],.57);
      shape(0x48979a,[143,182,183,178,194,182,220,180,254,183,270,190,126,191],.55);
      tide(142);break;
    case 1:
      for(let i=0;i<5;i++){
        const d=23+67*i,y=33+10*i;
        shape(near,[d,y+104,d,y+25,d+19,y,d+49,y,d+62,y+26,d+62,y+104]);
        shape(edge,[d+3,y+102,d+3,y+24,d+20,y+4,d+50,y+4,d+59,y+25,d+59,y+102,d+54,y+102,d+54,y+30,d+46,y+11,d+22,y+11,d+9,y+29,d+9,y+102],.85);
        box(light,d+26,y+43,4,7,.8);
        for(const brace of [d+7,d+48]){
          shape(far,[brace,y+39,brace+4,y+37,brace+14,y+49,brace+14,y+54,brace+11,y+54],.94);
          box(near,brace,y+37,3,3);box(edge,brace,y+68,1,18,.59);
        }
      }
      shape(far,[8,173,388,162,390,194,13,194]);
      for(let j=0;j<12;j++){const x=9+32*j,y=174-j*.7;box(edge,x,y,26,2,.7);box(near,x+5,y-3,4,9)}
      shape(edge,[22,185,253,165,381,172,379,174,254,168,23,190],.82);break;
    case 2:
      shape(far,[10,157,49,139,92,148,151,158,213,147,250,138,304,139,345,121,390,145,390,194,11,194]);
      for(let i=0;i<7;i++){
        const n=hash(v.motif,i),x=11+i*59+(n%19-9),start=18+(n>>>8)%23,
          sway=(i%2?1:-1)*(8+(n>>>15)%12),end=x+sway;
        shape(near,[x-9,start,x+12,start-2,x+18,start+29,x+sway/2+13,94,end+13,126,
          end+35,155,end+22,158,end+3,145,end-14,159,end-29,163,end-17,147,end-4,117,
          x+sway/2-5,83,x-4,start+28]);
        shape(edge,[x-5,start+2,x+1,start+2,x+7,start+30,x+sway/2+4,78,end+2,116,end-9,147,
          end-14,151,end-4,112,x+sway/2,80,x+3,start+36],.69);
        const d=i%2?1:-1;
        shape(far,[x+2,75,x+d*12,60,x+d*26,47,x+d*37,49,x+d*25,53,x+d*15,73,x+d*5,94],.96);
        for(let j=0;j<5;j++)box(j%3?air:edge,end+((n>>>(j*5))%34)-5,126+j*9,2+(j%3),6+j%4,.61);
      }
      tide(143);break;
    case 3:
      shape(far,[10,165,61,125,96,109,133,66,156,76,197,103,222,94,260,46,285,70,308,105,347,106,389,162,389,194,10,194]);
      for(let i=0;i<9;i++){
        const n=hash(v.motif,i),x=11+i*46+(n%21-10),tip=49+(n>>>5)%60,side=15+(n>>>13)%21,low=14+(n>>>16)%21;
        shape(edge,[x-side,34,x-14,27,x+side,30,x+9,50,x+3,tip,x-7,tip+low,x-13,70],.67);
        shape(light,[x-10,32,x+3,33,x-1,tip-6,x-7,tip+low-6,x-9,63],.56);
        box(air,x+4,58,3,11,.74);
      }
      shape(near,[13,193,51,172,106,183,139,158,184,178,228,167,260,182,331,159,368,172,391,191]);
      break;
    case 4:
      for(let i=0;i<9;i++){
        const x=12+i*48,n=hash(v.motif,i),top=33+n%66,y=182-(i%3)*15;
        shape(i%2?far:near,[x-14,y,x-9,top+22,x+7,top,x+28,top+17,x+23,y]);
        shape(edge,[x-8,top+22,x+7,top,x+13,top+24,x+9,y,x-1,y],.75);
        shape(light,[x+7,top+4,x+13,top+11,x+10,top+34,x+7,top+44],.72);
      }break;
    case 5:
      for(let i=0;i<4;i++){
        const x=13+100*i,top=31+(i%2)*10;
        shape(near,[x,194,x,top+25,x+10,top+10,x+38,top,x+69,top+9,x+83,top+23,x+83,194]);
        shape(0x9e6d54,[x+9,192,x+9,top+28,x+22,top+13,x+40,top+9,x+61,top+14,x+73,top+28,x+73,192],.86);
        shape(0x614753,[x+10,153,x+31,136,x+34,108,x+41,108,x+41,140,x+62,129,x+70,139,x+71,192,x+10,192]);
        box(edge,x+2,166,79,5,.9);box(near,x+4,175,76,19);
      }
      box(light,52,111,3,47,.9);box(light,152,103,3,54,.85);box(light,252,116,3,42,.83);
      break;
    case 6: {
      // The room is already inside the fortress. Recesses belong to the
      // rear masonry; there is no detached exterior silhouette or skyline.
      const slate=0x34313e,voidStone=0x22232f,warm=0x8e695c,mortar=0x292a34;
      const piers=pierXs;
      const arch=(cx:number,w:number,top:number,b:number)=>{
        return [cx-w,b,cx-w,top+44,cx-w+8,top+28,cx-w+22,top+12,cx-15,top+3,cx,top,
          cx+15,top+3,cx+w-22,top+12,cx+w-8,top+28,cx+w,top+44,cx+w,b];
      };
      for(let j=0;j<3;j++){
        // A relief replaces this wall opening; do not show a second arch
        // rising behind its frame. Keep the piers carrying the ceiling.
        if(v.reliefBays?.has(j))continue;
        const left=piers[j],right=piers[j+1],cx=(left+right)/2,w=(right-left)/2-12;
        const top=25+(j===1?-5:7),base=181+(j===1?4:0);
        shape(mortar,arch(cx,w+8,top-5,base+2),.87);
        shape(0x6a5454,arch(cx,w+5,top,base),.90);
        shape(voidStone,arch(cx,w-2,top+8,base),.94);
        // Lit arris on the near jamb, and the shadowed return behind it.
        shape(slate,[cx-w+1,base,cx-w+1,top+47,cx-w+9,top+33,cx-w+25,top+22,
          cx-w+16,top+43,cx-w+14,base],.96);
        shape(0x171b27,[cx+w-3,base,cx+w-3,top+48,cx+w-9,top+35,cx+w-18,top+29,
          cx+w-14,top+52,cx+w-17,base],.77);
        box(0x45404b,cx-w+14,base-12,(w-14)*2,9,.53);
        box(0x857064,cx-w+3,base-1,(w-3)*2,3,.49);
        // The small blocked recess/vent reads as depth, not a second door.
        const o=j===1?19:13,y=top+62;
        if(!v.visibleDetails||v.visibleDetails.has('window-'+j)){
          slit(cx-o/2,y,o,33,0x897068);
          box(voidStone,cx+3,y+10,1,18,.62);
        }
        const stonework=arch(cx,w+2,top+2,base-3);
        for(let i=1;i<10;i++){
          const [sx,sy]=stonework.slice(i*2,i*2+2);
          box(0xb18872,sx-2,sy+2,5,2,.56);
        }
        for(const [x,y,w2] of [[left+13,113,12],[right-24,146,11],[cx-14,164,18],[cx+6,172,13]])
          box(far,x,y,w2,1,.43);
      }
      for(const [i,x] of piers.entries()){
        const roof=v.ceiling?.[i]??oy;
        const sy=Math.min(4,Math.round((roof-oy)/k));
        box(mortar,x-9,sy,19,194-sy,.84);
        box(slate,x-6,sy,13,195-sy,.93);
        box(0x63535a,x-5,sy,4,191-sy,.87);
        for(let row=0;row<20;row++){
          const y=-14+row*11;
          if(y<sy||y>185)continue;
          box(mortar,x-8,y,17,1,.78);
          box(warm,x-5,y+1,7+row%5,1,.50);
        }
        box(0x57454b,x-12,54,24,7,.90);
        box(warm,x-10,54,20,2,.78);
        box(mortar,x-13,186,25,11,.99);
        box(0x8b6a60,x-11,186,21,2,.71);
        box(0x65545a,x-12,194,24,3,.88);
      }
      // A hanging cloth is fastened to a real pier. Depth and stonework
      // continue past it; props at ground level remain in front.
      if(!v.visibleDetails||v.visibleDetails.has('cloth')){
      const x=268,y=75;
      box(0x2b2630,x-13,y-3,26,4,.93);
      shape(0x6b3f4b,[x-9,y,x+10,y,x+8,y+50,x+2,y+55,x-8,y+48],.93);
      shape(0x975b5b,[x-7,y+2,x-3,y+2,x-3,y+47,x-7,y+44],.72);
      box(0xb78a70,x-1,y+15,3,14,.69);box(0xb78a70,x-4,y+19,9,2,.68);
      }
      break;
    }
    case 7:
      for(let n=0;n<3;n++){
        const x=19+n*123,y=54+(n%2)*14;
        shape(near,[x,191,x,y+27,x+12,y+9,x+37,y,x+72,y+3,x+103,y+28,x+103,191]);
        shape(far,[x+11,187,x+11,y+28,x+26,y+14,x+48,y+9,x+73,y+14,x+93,y+29,x+93,187]);
        slit(x+43,y+30,19,45,0x95b6a8);
        box(edge,x-2,137,108,6,.83);box(near,x+3,166,98,19);
      }
      box(0x50898e,12,144,377,46,.41);tide(139);break;
  }
  // Edge fragments and broken horizontal seams share the wall palette.
  for(let i=0;i<23;i++){
    const n=hash(v.motif,i+99),x=14+n%370,y=36+(n>>>8)%149;
    box(i%4?far:edge,x,y,3+n%8,i%5?1:2,i%4?.45:.35);
  }
  if(v.kind!==6)box(near,7,192,387,6,.66);
}
