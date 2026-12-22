import type Phaser from 'phaser';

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
  g.fillStyle(0x101018,.36).fillEllipse(x,y-1,45,9);
  g.lineStyle(2,0x15141c,.98).fillStyle(a.cloth);
  polygon(g,x,bodyY,d,a.outer);
  g.lineStyle(1,a.light,.85).fillStyle(a.light,.46);
  polygon(g,x,bodyY,d,a.trim);
}
export function residentCrest(key:string){
  const {crest,light}=outfits[key];
  const color='#'+light.toString(16).padStart(6,'0');
  return `<svg viewBox="0 0 20 20" fill="none" stroke="${color}" stroke-width="1.25" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${crest}"/></svg>`;
}
