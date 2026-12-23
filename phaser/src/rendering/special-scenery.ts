import type Phaser from 'phaser';
import type {FieldObject} from '../world/features';
import {brass,emberLight,ink,stoneMix} from './world-material';

const W=146,H=94,X=73;
const palettes:Record<string,[number,number,number,number,number]>={
  coves:[0x283a43,0x405253,0x586357,0x5e4937,0xb7aa75],
  panta:[0x213c33,0x394d39,0x67704a,0x594634,0xb3ba71],
  mines:[0x3c353b,0x564744,0x74625a,0x684d3c,0xd18d56],
  cristall:[0x2d394e,0x414d66,0x586779,0x4c484d,0x8ac2c5],
  gel:[0x344555,0x465b6b,0x637b86,0x494754,0x9dc2c7],
  tron:[0x392937,0x59434f,0x76606a,0x654340,0xcf9674],
  exterior:[0x3e4942,0x586357,0x727963,0x68533e,0xc0ad71],
  cripta:[0x293f3b,0x3e534c,0x577065,0x574946,0x8db6a4],
  fortalesa:[0x353140,0x4c4655,0x68616a,0x5b483f,0xc18a6b]
};
type Graphics=Phaser.GameObjects.Graphics;
type Part='archive'|'chamber'|'altar'|'spring'|'camp'|'market'|'survey'|'shrine'|'wayfarer';

function part(o:FieldObject):Part|undefined{
  if(o.ruin){
    switch(o.kind){
      case 'glasshouse':return 'spring';
      case 'tides':return 'archive';
      case 'observatory':return 'survey';
      case 'routes':return 'altar';
      default:return 'shrine';
    }
  }
  if(o.choices)return 'shrine';
  switch(o.event?.scene){
    case 'library':return 'archive';
    case 'chamber':return 'chamber';
    case 'altar':return 'altar';
    case 'spring':case 'creature':return 'spring';
    case 'refuge':return 'camp';
    case 'merchant':case 'market':return 'market';
    case 'cartographer':return 'survey';
    case 'memorial':return 'shrine';
    case 'traveler':case 'missing':return 'wayfarer';
  }
}

function art(g:Graphics,kind:Part,theme:string,used:boolean){
  const [stone,mortar,edge,wood,accent]=palettes[theme]??palettes.coves;
  const black=ink,shade=stoneMix(black,stone,.27),base=stoneMix(black,stone,.59),lamp=used?accent:emberLight;
  // Integer geometry and a repeatable, tile-scale chip pattern. No antialiased
  // gradients or isolated UI-style frames. The cavern remains visible at the edges.
  const rect=(c:number,x:number,y:number,w:number,h:number,a=1)=>g.fillStyle(c,a).fillRect(x,y,w,h);
  const tri=(c:number,x:number,y:number,u:number,v:number,p:number,q:number,a=1)=>g.fillStyle(c,a).fillTriangle(x,y,u,v,p,q);
  const grain=(x:number,y:number,w:number,h:number,c:number,n:number,s:number)=>{
    for(let i=0;i<n;i++){
      const u=((i*43+i*i*3+s*59)>>>0)%Math.max(1,w-4);
      const v=((i*29+i*i*7+s*53)>>>0)%Math.max(1,h-2);
      rect(c,x+u,y+v,i%3+1,i%4===0?2:1,i%2===0?.37:.25);
    }
  };
  const block=(x:number,y:number,w:number,h:number,c=stone)=>{
    rect(black,x+1,y+1,w-2,h, .72);
    rect(c,x,y+1,w-1,h-2);
    rect(edge,x+1,y+1,w-4,1,.56);rect(mortar,x+2,y+2,1,h-5,.80);
    rect(shade,x+w-3,y+3,2,h-4,.50);grain(x+2,y+2,w-5,h-3,edge,Math.ceil(w/8),x+y);
  };
  const rubble=(x:number,y:number,s:number)=>{
    block(x,y,s,4);block(x+Math.floor(s/3),y-2,Math.floor(s/2),3,mortar);
  };
  const lantern=(x:number,y:number)=>{
    rect(black,x-3,y-3,7,9);rect(wood,x-2,y-2,5,7);
    rect(brass,x-2,y-2,5,1,.65);rect(lamp,x-1,y,3,3,.9);rect(lamp,x,y-1,1,6,.83);rect(lamp,x-5,y-3,11,11,.10);
  };
  const brickwork=(x:number,w:number,top:number,bottom:number)=>{
    for(let y=top;y<bottom;y+=8)for(let xx=x-(y%16===top%16?0:9);xx<x+w;xx+=18){
      const a=Math.max(x,xx),b=Math.min(x+w,xx+18);
      if(b-a>3)block(a,y,b-a,Math.min(8,bottom-y+1));
    }
  };
  const surround=()=>{
    // Recessed arch: terraced voussoirs over a dark, horizontally coursed wall.
    const corners=[53,42,33,26,21,17,14,12,11,10,9,9,9,9,9];
    const bands=12;
    for(let i=0;i<bands;i++){
      const y=5+i*7,inset=corners[i],next=corners[Math.min(i+1,corners.length-1)];
      const left=Math.round((inset+next)/2);
      if(W-2*left>0){rect(black,left+1,y,W-2*left-2,7,.90);rect(base,left+3,y+1,W-2*left-6,5,.88);}
      if(i<10){
        block(inset-1,y,8,7,i%3===0?mortar:stone);
        block(W-inset-7,y,8,7,i%4===0?mortar:stone);
      }
      if(i>2&&i%2===0){const xx=left+14+(i*19)%Math.max(24,W-left*2-38);rect(edge,xx,y+4,10+i%6,1,.29);}
      if(W-2*left>12)grain(left+5,y+1,W-2*left-10,6,mortar,Math.max(3,Math.floor((W-2*left)/6)),i+18);
    }
    // Bond the arch into the surrounding rock with irregular joints.
    for(let i=0;i<6;i++)for(const d of [1,-1]){
      const inset=corners[i+3],y=26+i*7,l=3+(i*3)%8,xx=d===1?inset-1-l:W-inset+1;
      rect(stone,xx,y,l,5,.67);rect(mortar,xx+1,y,l-2,1,.42);grain(xx,y+1,l,3,edge,2,i+13*d);
    }
    block(56,5,14,8,mortar);block(69,3,9,11,mortar);block(77,5,13,8,mortar);
    for(const x of [10,126]){block(x-2,77,14,8,mortar);block(x-3,85,16,6);}
  };
  const stand=(x:number,top:number,bottom:number)=>{
    block(x-12,bottom-5,24,5,mortar);block(x-7,top+7,14,bottom-top-11,stone);
    block(x-16,top,32,8,mortar);rect(edge,x-11,top+1,19,1,.55);
  };
  const lectern=(x:number,y:number,leaf:number)=>{
    rect(black,x-13,y-1,26,6);rect(wood,x-12,y,24,3);rect(wood,x-2,y+3,4,19);
    rect(black,x+1,y+4,2,18,.50);rect(wood,x-8,y+20,16,3);rect(edge,x-2,y+4,1,15,.55);
    tri(leaf,x-13,y,x-9,y-7,x,y-2);tri(leaf,x,y-2,x+10,y-7,x+13,y);
    rect(leaf,x-11,y-1,22,2);rect(wood,x,y-3,1,4);rect(wood,x-8,y-2,4,1,.62);rect(wood,x+5,y-3,4,1,.62);
  };
  const shelf=(x:number,w:number,s:number)=>{
    rect(black,x-1,24,w+2,58);rect(wood,x,25,w,53);
    rect(shade,x+2,27,w-4,49);rect(edge,x+1,27,1,49,.55);
    for(let i=0;i<4;i++){
      const y=36+i*12;
      rect(wood,x+2,y+1,w-4,2);rect(edge,x+3,y+1,w-6,1,.42);
      for(let a=4,j=0;a<w-5;j++){
        const d=2+(j+i+s)%3,h=4+(j*3+i*5+s)%6;
        if((j+2*i+s)%5!==0){
          const c=[0x8c5c53,wood,accent,0x646e6a,0x79675f,edge][(j+2*i+s)%6];
          rect(c,x+a,y+1-h,d,h);rect(0xc0b89b,x+a,y+2-h,d-1,1,.39);
          if(h>7)rect(black,x+a,y-1,d,1,.45);
        }
        a+=d+1;
      }
    }
    block(x-2,76,w+4,5,mortar);grain(x,26,w,50,edge,15,s);
  };
  const cloth=(x:number,y:number,w:number,h:number,c:number)=>{
    rect(black,x-3,y-1,w+6,3);rect(edge,x-3,y-2,w+6,1,.74);
    for(let i=0;i<w;i+=3)rect(c,x+i,y+2,Math.min(3,w-i),h-Math.floor(Math.abs(i-w/2)/3),i%9===0?.50:.75);
    rect(edge,x+1,y+2,1,h-5,.35);rect(accent,x+w-2,y+2,1,h-5,.36);grain(x,y+3,w,h-3,edge,9,x);
  };

  switch(kind){
    case 'archive':
      surround();
      for(const xx of [18,88]){
        brickwork(xx,40,22,82);
        rect(black,xx+3,24,33,51,.72);
        block(xx,21,39,5,mortar);
        block(xx,74,40,8,mortar);
      }
      shelf(21,33,6);shelf(91,34,11);
      lantern(61,56);lantern(86,57);
      lectern(X,63,used?accent:0xd9bf84);
      rect(wood,53,79,6,2);rect(lamp,55,77,2,1,.66);
      rect(wood,88,81,7,2);rect(mortar,91,79,6,2);
      break;
    case 'spring':
      for(let i=0;i<6;i++)block(62+i%2*4,25+i*6,20+((i*3)%11),8,i%2?stone:mortar);
      block(46,45,54,10,mortar);block(52,54,42,12,stone);
      block(35,71,76,15,mortar);rect(black,39,71,69,4);
      rect(accent,40,71,65,3,.81);rect(lamp,58,72,14,1,.76);
      for(let i=0;i<6;i++)rect(i%2?lamp:accent,72+i%3,56+i*3,2,4,used?.50:.74);
      for(const x of [23,31,109,119]){rubble(x,82,12);rect(accent,x+3,79,6,1,.68);rect(accent,x+7,76,2,4,.72);}
      break;
    case 'market':
      rect(shade,19,39,109,43,.83);brickwork(24,98,40,84);
      for(const x of [22,62,99,122]){rect(black,x,34,5,52);rect(wood,x+1,35,3,50);rect(edge,x+1,38,1,46,.55);}
      for(let i=0;i<13;i++){const y=33+Math.floor(Math.abs(i-6)/2);rect(i%2===0?wood:mortar,16+i*9,y,9,10);rect(edge,16+i*9,y,9,1,.57);}
      cloth(22,42,18,14,wood);cloth(104,42,21,14,wood);
      rect(black,36,64,76,17);rect(wood,38,65,73,3);rect(wood,42,68,64,11);
      grain(43,68,62,10,edge,16,42);rect(edge,38,64,72,1,.80);
      for(let i=0;i<8;i++){const x=43+i*8,y=59-i%3;rect(black,x-1,y,7,6);rect(i%3===0?accent:edge,x,y,4,5);rect(lamp,x+1,y-2,2,3,.73);}
      lantern(35,55);lantern(110,55);
      break;
    case 'camp':case 'wayfarer':
      brickwork(29,88,51,87);
      for(let i=0;i<18;i++){
        const dx=i*6,left=17+dx,y=50-Math.round((54-Math.abs(54-dx))*.53);
        rect(black,left-1,y,7,12);rect(i%3===0?edge:wood,left,y+1,6,9,.96);
      }
      for(const x of [24,119]){rect(wood,x,56,4,30);rect(edge,x+1,57,1,28,.52);}
      rect(shade,32,73,31,10);rect(edge,33,73,29,2,.75);rect(wood,36,76,21,3);
      rect(wood,92,70,19,14);rect(mortar,94,71,15,2);rect(black,95,78,13,1);rect(lamp,101,77,3,3);
      if(kind==='camp'){rubble(63,82,24);tri(lamp,62,82,73,71,84,82,.70);tri(0xffd69a,68,81,73,75,77,81,.80);}
      else{rect(wood,67,62,13,20);rect(edge,70,60,8,4,.73);rect(accent,69,67,10,2,.86);}
      break;
    case 'survey':
      brickwork(26,94,43,86);cloth(33,41,18,29,stone);cloth(96,41,17,29,stone);
      rect(wood,49,43,47,24);rect(lamp,52,45,41,19,.78);rect(shade,52,45,41,1);
      for(let i=0;i<13;i++){rect(mortar,55+i*2,53+(i*7)%7,5,1,.58);rect(mortar,58+(i*7)%29,48+i,1,3,.72);}
      lectern(X,68,used?accent:0xd6c290);lantern(42,72);lantern(105,72);
      break;
    case 'altar':case 'chamber':case 'shrine':
      surround();cloth(23,30,20,38,wood);cloth(102,30,20,38,wood);
      if(kind==='chamber'){
        brickwork(55,36,35,83);rect(black,61,44,23,36);
        for(let i=0;i<3;i++){rect(mortar,64+i*8,44,3,35);rect(edge,64+i*8,44,1,34,.74);}
        rect(black,56,77,34,5);block(53,81,40,5,mortar);
      }else{
        stand(X,66,86);block(59,50,29,13,stone);block(63,44,21,8,mortar);
        tri(lamp,73,44,66,53,80,53,.85);tri(lamp,66,54,80,54,73,63,.7);
        rect(black,72,51,2,6);rect(accent,71,53,4,2);
      }
      lantern(46,73);lantern(100,73);
      break;
  }
  rect(black,15,89,116,3,.78);rect(shade,9,92,128,2,.57);
  for(let i=0;i<8;i++){const x=9+i*16+(i*3)%4;rubble(x,87+i%3,10+i%4*2);}
  grain(9,88,126,5,edge,32,71);
}

/** Stable, locally themed stamps; existing pixels and triggers stay at the same
 * world coordinates. Cached once per theme, scene family and spent state. */
export function sceneryTexture(scene:Phaser.Scene,o:FieldObject,theme:string):string|undefined{
  const kind=part(o);
  if(!kind)return;
  const used=o.done||o.restored,key='vx-scenery-'+theme+'-'+kind+'-'+Number(used);
  if(scene.textures.exists(key))return key;
  const g=scene.make.graphics({x:0,y:0},false);
  art(g,kind,theme,used);
  g.generateTexture(key,W,H);
  g.destroy();
  return key;
}
