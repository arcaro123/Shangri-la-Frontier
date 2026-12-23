import type Phaser from 'phaser';
import {brass,emberLight,ink,stoneMix} from '../rendering/world-material';

// World-pixel silhouettes drawn behind the animated character. Each role has
// its own piece of kit, not just a tint on the original sheet.
type Points=readonly number[];
type Outfit={light:number;cloth:number;kind:string;crest:string;outer:Points;trim:Points};
export const outfits:Readonly<Record<string,Outfit>>={
  iora:{light:0x79d5d0,cloth:0x295a62,kind:'Estoig de cartes',crest:'M3 5l5-2 4 2 5-2v12l-5 2-4-2-5 2zM8 3v12m4-10v12',
    outer:[-9,48,-27,62,-34,57,-33,47,-22,35,-9,34],trim:[-27,59,-31,54,-18,42,-14,44]},
  neri:{light:0xbba3f0,cloth:0x513b70,kind:'Escut de guàrdia',crest:'M10 2l6 3v6l-2 4-4 3-4-3-2-4V5zM10 5v9M7 9h6',
    outer:[-13,55,-32,53,-38,46,-38,29,-28,19,-18,22,-9,31],trim:[-31,49,-35,44,-35,31,-28,23,-23,25,-31,32]},
  bram:{light:0xf2bc74,cloth:0x654932,kind:'Martell d’obra',crest:'M3 4h13v5h-5v7H8V9H3zM4 13l-2 3h4',
    outer:[-10,52,-20,56,-23,62,-39,64,-40,53,-24,49,-22,43,-17,20,-11,19],trim:[-36,61,-37,55,-26,53,-23,58,-26,60]},
  luma:{light:0xa9e6aa,cloth:0x3e654f,kind:'Fanals de cura',crest:'M7 2h6v4l3 3v7H4V9l3-3zM8 11h4m-2-2v5',
    outer:[-15,63,-29,67,-32,59,-29,47,-27,28,-35,25,-35,13,-21,13,-21,25,-24,28,-22,48,-14,40],trim:[-32,15,-24,15,-24,23,-32,23,-32,15]},
  orun:{light:0xd9aeef,cloth:0x604976,kind:'Còdex encadenat',crest:'M3 4l4-1 3 2 3-2 4 1v12l-4-1-3 2-3-2-4 1zM10 5v12M6 7l2 1m5 0 2-1',
    outer:[-12,54,-24,59,-34,54,-34,23,-26,20,-13,27,-10,25],trim:[-30,51,-30,25,-25,24,-25,52,-20,50,-20,48,-15,49]},
  sira:{light:0xf6a57b,cloth:0x713e4b,kind:'Capa de ruta',crest:'M3 15L9 4l3 5 2-3 4 9zM8 12l2-3 2 3',
    outer:[-11,49,-23,56,-38,43,-40,30,-32,33,-29,22,-26,13,-13,29,-9,42],trim:[-33,35,-29,35,-25,26,-18,35,-19,39,-24,34]},
  ves:{light:0xd7e9a1,cloth:0x506447,kind:'Cistell i herbes',crest:'M5 8h10l2 4-2 5H5l-2-5zM7 8v-2l3-3 3 3v2m-7 4h8m-7 3h6',
    outer:[-11,45,-22,48,-29,42,-34,48,-33,38,-27,35,-32,32,-31,28,-26,28,-26,22,-21,26,-20,20,-18,31,-12,30,-11,15],
    trim:[-30,41,-32,38,-27,38,-24,42,-21,40,-18,41,-16,35,-14,34,-13,30]},
  tarek:{light:0xfb9c60,cloth:0x644338,kind:'Pinces de forja',crest:'M5 3l2 2-1 4 2 3 7 5m0-14-2 2 1 4-2 3-7 5M8 10h4',
    outer:[-12,52,-26,62,-32,59,-34,63,-37,61,-39,56,-37,49,-33,49,-33,54,-30,56,-19,44,-12,27,-6,32],trim:[-35,57,-34,52,-32,56,-28,58,-24,54,-22,55]},
  eloi:{light:0xf0dda0,cloth:0x60585d,kind:'Bastó de pelegrí',crest:'M7 18V4l3-2 3 2v3l-2 2H7m0 4h7v3h-3',
    outer:[-10,54,-20,58,-29,54,-31,60,-38,64,-42,60,-42,53,-36,48,-31,52,-29,12,-33,7,-34,15,-37,15,-39,6,-34,1,-29,1,-25,8,-25,33,-13,34],
    trim:[-37,56,-36,52,-32,54,-32,58,-36,61]},
};
const point=(x:number,y:number,d:number,a:Points,i:number)=>({x:x+a[i]*d,y:y-a[i+1]});
function polygon(g:Phaser.GameObjects.Graphics,x:number,y:number,d:number,coords:Points){
  const vertices=[];
  for(let i=0;i<coords.length;i+=2)vertices.push(point(x,y,d,coords,i));
  g.fillPoints(vertices,true);g.strokePoints(vertices,true,true);
}
export function residentSilhouette(g:Phaser.GameObjects.Graphics,key:string,x:number,y:number,flip:boolean,step:number){
  const a=outfits[key];if(!a)return;
  // A small synchronous bob keeps the accessory tied to the same walk cycle.
  const d=flip?-1:1,bodyY=y-(step===1||step===5?1:0);
  const X=Math.round(x),Y=Math.round(bodyY),light=stoneMix(a.light,emberLight,.14);
  g.fillStyle(ink,.31).fillEllipse(X,y-1,49,10).fillStyle(ink,.46).fillEllipse(X,y-1,31,6);
  g.lineStyle(2,ink,.98).fillStyle(a.cloth);
  polygon(g,X,Y,d,a.outer);
  g.lineStyle(1,light,.8).fillStyle(light,.44);
  polygon(g,X,Y,d,a.trim);
  const a0=a.trim[0],a1=a.trim[1];
  g.fillStyle(light,.68).fillRect(X+a0*d,Y-a1,2,1);
}
export function residentCrest(key:string){
  const {crest,light}=outfits[key];
  const color='#'+light.toString(16).padStart(6,'0');
  return `<svg viewBox="0 0 20 20" fill="none" stroke="${color}" stroke-width="1.25" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${crest}"/></svg>`;
}

// A small workstation for every resident, drawn in the same pixel scale
// as the accessories and built into the floor behind the actor.
export function residentWork(g:Phaser.GameObjects.Graphics,key:string,x:number,y:number,phase:number,working:boolean){
  const a=outfits[key];if(!a)return;
  const t=(phase%1+1)%1,ox=Math.round(x),f=Math.floor(y);
  const rect=(color:number,dx:number,dy:number,w:number,h:number,alpha=1)=>g.fillStyle(color,alpha).fillRect(ox+dx,f-dy,w,h);
  const speck=(dx:number,dy:number)=>rect(a.light,dx,dy,2,2);
  const legs=()=>{rect(0x282329,-15,19,4,19);rect(0x282329,13,19,4,19);rect(a.cloth,-19,23,40,6);rect(stoneMix(a.light,brass,.55),-19,24,40,1,.62)};
  rect(ink,-23,3,46,3,.59);rect(ink,-15,1,30,1,.50);
  switch(key){
    case 'iora':
      legs();rect(0xcbb48a,-14,27,31,4);rect(0x647365,-10,27,16,1);
      if(working){speck(Math.round(-13+30*t),31);rect(0xd0d5bf,Math.round(-14+29*t),33,5,1)}
      break;
    case 'neri':
      rect(0x302430,4,32,5,31);rect(0x514560,-13,36,37,4);rect(a.cloth,-8,32,14,19);
      rect(a.light,-6,32,10,2,.75);rect(a.light,-1,28,2,12,.5);
      if(working)rect(0xebd8ff,Math.round(-8+t*12),30,2,2,.85);
      break;
    case 'bram':
      rect(0x3c3937,-18,14,36,13);rect(0x656060,-19,17,38,5);rect(0x494648,-13,12,10,2);rect(0x222431,3,7,10,1);
      if(working&&t<.22){speck(-8+Math.round(t*30),21+Math.round(t*36));speck(13-Math.round(t*20),18+Math.round(t*25))}
      break;
    case 'luma':
      legs();rect(0x76866d,-10,31,16,3);rect(0x485b4d,-7,29,10,6);rect(a.light,11,39,4,14,.77);
      if(working&&t<.67){rect(a.light,-4+Math.floor(t*13),32+Math.floor(t*18),3,3,1-t);speck(-13,36)}
      break;
    case 'orun':
      legs();rect(0x7d5665,-18,25,38,6);rect(0xd3be9c,-10,30,22,6);rect(0x574858,0,30,1,6);
      if(working){rect(a.light,t<.5?-9:1,47-Math.round(t*9),8,2,.65);speck(t<.5?-7:7,32)}
      break;
    case 'sira':
      legs();rect(0x753e48,-17,27,34,8);rect(a.light,-13,24,25,1,.8);rect(0x3a242f,-6,29,4,5);
      if(working){rect(0xbfab8e,Math.round(-16+t*28),32,6,1,.9);speck(Math.round(-15+t*28),31)}
      break;
    case 'ves':
      rect(0x483a35,-16,15,34,15);rect(0x806950,-17,17,36,3);
      for(let n=0;n<5;n++)rect(n%2?0xa9c485:0x5c9467,-13+6*n,20+(n%3)*3,3,8+(n%2)*2);
      if(working){speck(Math.round(-12+25*t),24+Math.round(t*5));rect(a.light,-8,17,14,2,.58)}
      break;
    case 'tarek':
      rect(0x514351,-10,16,20,16);rect(0x46414e,-23,23,46,8);rect(0x757381,-20,24,41,2);
      if(working&&t<.36)for(let n=0;n<5;n++){
        const d=n-2;rect(n%2?0xffd69a:0xdf8848,2+Math.round(d*t*45),24+Math.round(t*(20+n*6)),2,2,1-t*2);
      }
      break;
    case 'eloi':
      rect(0x4c3f41,-16,7,34,7);rect(0x9a7a5a,-10,19,5,12);rect(0xcba977,7,23,4,16);
      rect(0xffcc79,-9,24,3,5,working?.55+t*.4:.85);rect(0xffd49d,7,27,2,4,working?.78+.19*(1-t):.85);
      if(working)rect(a.light,13,28+Math.round(11*t),2,2,1-t);
      break;
  }
}
