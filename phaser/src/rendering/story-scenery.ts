import {contactInks,paintContact,sceneryContact,type Contact,type ContactMap} from './scenery-contact';
import {craft,panelGrain,paintVault} from './scenery-craft';
import type Phaser from 'phaser';
import {TILE,type Region} from '../world/region';
import {inSecret} from '../world/secret-room';
import {prefs} from '../ui/preferences';
import {biomeDecor,type DecorSet} from './biome-decor-art';
import type {PortalSetting} from './living-scenery';
import {storyScenery,type Tableau,type Prop} from './story-scenery-art';

type MapView=Pick<Region,'seed'|'theme'|'grid'|'w'|'h'|'secrets'|'objects'|'events'|'features'|'lifts'|'exterior'|'gallery'>;
type Stage={tx:number;ty:number;x:number;y:number;rank:number;height:number;span:number;size:number};
export type ScenePlacement=Stage&{scene:Tableau;flip:boolean;wear:number};
export const SCENES_CAP=4;
export type SceneryFootprint={left:number;right:number;top:number;bottom:number};
export function collidesWithArchitecture(p:{x:number;y:number;size:number},d:SceneryFootprint){
  // Conservative envelope around the full painted composition and its footing.
  const extent=Math.ceil(57*p.size)+5,height=Math.ceil(71*p.size)+4;
  return p.x+extent>d.left-2&&p.x-extent<d.right+2&&p.y-height<d.bottom-1&&p.y>d.top+1;
}
const hash=(x:number,y:number,n:number)=>(Math.imul(x+599,73856093)^Math.imul(y+71,19349663)^Math.imul(n+23,83492791))>>>0;

/** Ground footprint and headroom are verified against the real room grid. */
export function placeStoryScenery(r:MapView,doors:PortalSetting[]=[], footprints:readonly SceneryFootprint[]=[]):ScenePlacement[]{
  const catalog=storyScenery[r.theme];if(!catalog)return [];
  const avoid=[...r.objects,...(r.features??[]),...(r.events??[]),...doors],candidates:Stage[]=[];
  const open=(x:number,y:number)=>r.grid[y]?.[x]==='.'&&!r.secrets.some(s=>inSecret(s,x,y));
  for(let ty=3;ty<r.h-2;ty++)for(let tx=3;tx<r.w-3;tx++){
    const origin=(tx+.5)*TILE,y=ty*TILE;
    let span=2,height=0;
    for(let d=0;d<=2;d++)if(r.grid[ty][tx-d]!=='#'||r.grid[ty][tx+d]!=='#'){span=d-1;break;}
    if(span<1)continue;
    search:for(let h=1;h<=5;h++){
      for(let dx=-span;dx<=span;dx++)if(!open(tx+dx,ty-h))break search;
      height=h;
    }
    if(height<2)continue;
    if(r.exterior&&tx+span>=r.exterior[0]-1&&tx-span<=r.exterior[1]+1)continue;
    if(r.gallery&&tx+span>=r.gallery.lo&&tx-span<=r.gallery.hi&&Math.abs(r.gallery.floor-ty)<4)continue;
    if(r.lifts.some(l=>Math.abs(l.x-tx)<=span+1&&ty>=l.high-1&&ty<=l.low+1))continue;
    const rank=hash(tx,ty,r.seed),maxSize=Math.min(span===2?1.18:.77,(height*TILE-3)/71,.87+(rank>>>16)%19/50);
    let fitted:Stage|undefined;
    fitting:for(let shrink=0;shrink<=.57;shrink+=.14){
      const size=Math.max(.56,maxSize-shrink),extent=Math.ceil(57*size)+5;
      for(const offset of [0,-9,9,-14,14]){
        const x=origin+offset,trial={x,y,size};
        if(x-extent<(tx-span)*TILE||x+extent>(tx+span+1)*TILE)continue;
        if(footprints.some(d=>collidesWithArchitecture(trial,d)))continue;
        if(doors.some(d=>x+extent>d.left-16&&x-extent<d.right+16&&y-84<d.y+9&&y>d.top-10))continue;
        if(avoid.some(o=>{
          const large='kind' in o&&['portal','lore'].includes(o.kind);
          return Math.abs(o.x-x)<(large?extent+72:82)&&o.y>=y-134&&o.y<=y+(large?128:52);
        }))continue;
        fitted={tx,ty,...trial,rank,height,span};break fitting;
      }
    }
    if(fitted)candidates.push(fitted);

  }
  // Alternate through each fifth of the region so scenes aren't front-loaded.
  const bins:Stage[][]=Array.from({length:5},()=>[]);
  candidates.forEach(p=>bins[Math.min(4,Math.floor(p.tx*5/r.w))].push(p));
  bins.forEach(b=>b.sort((a,c)=>Math.min(c.height,3)-Math.min(a.height,3)||c.size-a.size||a.rank-c.rank));
  const selected:Stage[]=[];
  const goal=Math.min(23,Math.max(14,Math.ceil(r.w/16)));
  for(const [gap,vert] of [[11,5],[8,4],[6,3]]){
    const cursors=bins.map(()=>0);
    let searching=true;
    while(searching&&selected.length<goal){
      searching=false;
      for(let i=0;i<bins.length&&selected.length<goal;i++){
        const bin=bins[i];
        while(cursors[i]<bin.length){
          const p=bin[cursors[i]++];
          if(selected.some(q=>Math.abs(p.tx-q.tx)<gap&&Math.abs(p.ty-q.ty)<vert))continue;
          selected.push(p);searching=true;break;
        }
      }
    }
    if(selected.length>=10)break;
  }
  return selected.sort((a,b)=>a.tx-b.tx||a.ty-b.ty).map((p,i)=>{
    const lap=Math.floor(i/catalog.length);
    return {...p,scene:catalog[(i+r.seed%5)%catalog.length],flip:!!((i%catalog.length+(r.seed%7)+lap)%2),
      wear:(p.rank>>>9)%3};
  });
}
export function visibleStoryScenery(spots:readonly ScenePlacement[],x:number,y:number){
  const left=Math.floor(x/32)*32,top=Math.floor(y/32)*32;
  return spots.filter(p=>p.x>left-78&&p.x<left+750&&p.y>top-14&&p.y<top+449)
    .sort((a,b)=>Math.abs(a.x-left-320)+Math.abs(a.y-top-170)-Math.abs(b.x-left-320)-Math.abs(b.y-top-170))
    .slice(0,SCENES_CAP);
}

type G=Phaser.GameObjects.Graphics;
export function paintSceneProp(g:G,p:Prop,scene:ScenePlacement,set:DecorSet,sway=0,theme='coves'){
  const [kind,offset,scale,raise=0]=p,face=scene.flip?-1:1;
  const k=scale*scene.size,x=scene.x+face*offset*scene.size,y=scene.y+raise*scene.size;
  const moveX=(q:number)=>Math.round(x+face*q*k),moveY=(q:number)=>Math.round(y+q*k);
  const rec=(c:number,a:number,l:number,t:number,w:number,h:number)=>{
    const x1=moveX(l),x2=moveX(l+w),y1=moveY(t),y2=moveY(t+h);
    g.fillStyle(set.ink[c],a).fillRect(Math.min(x1,x2),y1,Math.max(1,Math.abs(x2-x1)),Math.max(1,y2-y1));
  };
  const pol=(c:number,a:number,points:number[][])=>g.fillStyle(set.ink[c],a)
    .fillPoints(points.map(([u,v])=>({x:moveX(u),y:moveY(v)})),true);
  const stroke=(c:number,a:number,pts:number[][],width=2)=>g.lineStyle(Math.max(1,Math.round(width*k)),set.ink[c],a)
    .strokePoints(pts.map(([u,v])=>({x:moveX(u),y:moveY(v)})),false);
  const solid=.81,low=.61,edge=.56;
  const pen={rec,pol,stroke};
  const block=(l:number,t:number,w:number,h:number)=>{
    rec(0,.79,l-1,t+1,w+2,h);rec(1,solid,l,t,w,h);
    pol(0,.34,[[l+w-3,t+1],[l+w,t],[l+w,t+h],[l+w-3,t+h-1]]);
    rec(2,edge,l+1,t,w-1,1);
    panelGrain(pen,theme,l,t,w,h,scene.wear);
  };
  switch(kind){
    case 'pier': {
      const {foot,variation,layers}=craft(theme);
      if(theme==='mines'||theme==='panta'){
        pol(1,.89,[[-8,0],[-8,-17],[-6,-35],[-9,-50],[6,-53],[9,-44],[6,-23],[10,0]]);
        panelGrain(pen,theme,-6,-43,12,39,scene.wear);
        for(const y of [-49,-27,-7]){rec(0,.76,-10,y,20,3);rec(2,.61,-9,y,18,1);rec(3,.44,5,y+1,2,1);}
        if(theme==='panta')stroke(2,.63,[[-7,-23],[-12,-17],[-8,-11],[-12,-3],[-16,0]],2);
      }else{
        const h=variation+44;
        for(let i=0;i<layers+2;i++){
          const w=12+(i===0?foot*.68:(i+scene.wear)%3*3),y=-i*h/(layers+1)-9;
          block(-w/2,y,w,i===0?9:Math.ceil(h/(layers+1)));
        }
        if(theme==='tron')for(const x of [-4,0,4])rec(2,.43,x,-47,1,39);
        if(theme==='gel')pol(2,.64,[[-9,-46],[-14,-36],[-11,-23],[-12,-15],[-7,-28],[-6,-44]]);
        if(theme==='cristall')pol(2,.72,[[5,-2],[9,-25],[13,-36],[17,-26],[19,-10],[14,-2]]);
      }
      break;
    }
    case 'arch':
      paintVault(theme,pen,scene.wear);
      break;
    case 'wall':
      for(let row=0;row<5;row++)for(let col=0;col<4-row%2;col++){
        if(row>=3&&(col===3||((row+col+scene.wear)%5===0)))continue;
        const u=-37+col*18+(row%2)*6,v=-((row+1)*9);
        block(u,v,17,8);if((row+col+scene.wear)%3===1)rec(0,.41,u+4,v+3,7,2);
      }
      break;
    case 'bridge': {
      if(theme==='panta'){
        for(const x of [-32,30]){block(x-4,-35,8,35);rec(2,.46,x-5,-30,10,2);}
        stroke(0,.58,[[-40,-32],[-28,-24],[-17,-19],[-5,-14]],2);
        stroke(0,.58,[[12,-18],[22,-23],[32,-30],[42,-33]],2);
        for(const x of [-37,-28,-19,20,29,38]){
          const y=-32+Math.round((40-Math.abs(x))*.6);
          pol(1,.87,[[x-5,y],[x+5,y+2],[x+3,y+8],[x-6,y+5]]);
          rec(2,.49,x-4,y+1,7,1);
        }
      }else{
        const deck=theme==='gel'?-42:theme==='tron'?-49:-45;
        block(-42,deck,25,6);block(17,deck+1,25,6);
        for(const d of [-1,1]) {
          block(d*29-5,deck+6,10,28);block(d*29-9,-12,18,11);
          stroke(2,.63,[[d*41,deck+5],[d*27,deck+7],[d*19,deck+13],[d*15,deck+20]],3);
          pol(1,.88,[[d*18,deck],[d*(10+scene.wear),deck+3],[d*15,deck+10],[d*22,deck+8]]);
          if(theme==='tron')for(let j=0;j<3;j++){rec(2,.49,d*(35-j*7)-1,deck-9,3,9);rec(1,.79,d*(35-j*7)-2,deck-9,5,1);}
          if(theme==='gel')for(let j=0;j<3;j++){
            const x=d*(24+j*6),y=deck+7+((j+scene.wear)%3)*3;
            pol(2,.64,[[x-2,y],[x+3,y-1],[x+1,y+13]]);
          }
          if(theme==='fortalesa'){rec(0,.77,d*29-6,deck-4,12,8);rec(3,.61,d*29-1,deck-2,2,2);}
        }
      }
      break;
    }
    case 'steps':
      for(let j=0;j<5;j++)block(-32+j*10,-40+j*8,11,40-j*8);
      stroke(0,.56,[[-13,-20],[-4,-14],[-8,-8],[-1,-3]],1);
      break;
    case 'beam':
      pol(0,.85,[[-32,-4],[29,-4],[35,-1],[27,4],[-28,4]]);
      stroke(2,edge,[[-29,-3],[9,-3],[10,-2],[27,-2]],2);
      for(const q of [-23,21])rec(0,.76,q,-4,3,7);
      break;
    case 'chain':
      for(let j=0;j<6+(scene.wear%2);j++){
        const u=Math.round(sway*j/6),v=j*5;
        stroke(0,.80,[[u-2,v],[u+2,v],[u+2,v+5],[u-2,v+5],[u-2,v]],1);
        rec(2,.67,u,v+1,1,3);
      }
      break;
    case 'flag':
      rec(0,.86,-12,-1,25,3);rec(2,edge,-11,0,23,1);
      pol(2,.55,[[-10,1],[9,1],[8,30],[3,27],[0,34],[-6,28],[-10,30]]);
      pol(1,.74,[[4,2],[9,1],[8,30],[3,27],[0,34],[1,24]]);
      stroke(2,.53,[[-7,2],[-7,18],[-8,25]],1);
      stroke(1,.94,[[-2,7],[-2,19],[-5,16],[2,16],[0,20]],1);
      stroke(0,.61,[[2,25],[0,31],[-3,29]],1);
      break;
    case 'statue': {
      block(-20,-8,40,8);block(-15,-13,30,6);
      if(theme==='panta'){
        pol(1,.90,[[-16,-13],[-12,-36],[-1,-53],[6,-45],[12,-34],[16,-13]]);
        pol(2,.61,[[-11,-34],[-2,-49],[3,-46],[6,-33],[0,-27],[-7,-31]]);
        stroke(0,.69,[[-8,-12],[-4,-27],[-8,-34],[1,-44]],2);
        rec(2,.55,-13,-22,4,2);rec(2,.55,10,-16,3,2);
      }else if(theme==='cristall'){
        pol(1,.95,[[-14,-13],[-17,-34],[-11,-47],[0,-55],[9,-56],[15,-37],[19,-13]]);
        pol(2,.66,[[-8,-12],[-7,-39],[0,-54],[7,-45],[6,-17]]);
        pol(0,.40,[[7,-45],[15,-37],[19,-13],[7,-13]]);
        stroke(3,.45,[[1,-53],[-4,-37],[-2,-22],[-7,-15]],1);
      }else{
        // Damp robes, a broken cowl or bashed armour are distinct silhouettes.
        const regal=theme==='tron',guard=theme==='fortalesa',flood=theme==='cripta';
        const wide=guard?18:regal?15:12;
        pol(1,.94,[[-wide,-13],[-wide+1,-22],[-7,-31],[-wide,-39],[-8,-46],[1,-48],[9,-45],[wide,-40],[11,-31],[wide,-19],[wide,-13]]);
        pol(2,.73,[[-wide+2,-38],[-2,-45],[5,-41],[4,-33],[-1,-22],[-4,-14],[-wide+3,-14],[-8,-27]]);
        pol(0,.44,[[6,-34],[wide,-40],[11,-31],[wide,-19],[wide,-13],[5,-13]]);
        for(let i=0;i<4;i++){
          const x=-9+i*5,d=regal?i*2:i;
          stroke(0,.63,[[x,-36+d],[x-1,-31],[x+1,-24],[x-2,-15]],1);
          if(i%2)rec(2,.48,x,-16,2,1);
        }
        if(guard){
          pol(1,.92,[[9,-38],[21,-36],[20,-25],[15,-20],[10,-26]]);
          stroke(2,.58,[[11,-37],[21,-35],[19,-26],[15,-22]],1);
        }
        if(regal)stroke(3,.44,[[-7,-45],[-1,-41],[5,-44],[4,-34],[-1,-30]],2);
        else if(flood)stroke(2,.37,[[-13,-22],[-6,-20],[4,-22],[13,-21]],1);
        else if(theme==='gel')stroke(3,.43,[[-13,-39],[-11,-43],[-8,-45],[-6,-42]],1);
        if(scene.wear===0&&theme!=='coves'){block(-4,-53,8,6);pol(2,.65,[[-6,-55],[-3,-60],[4,-58],[5,-52],[-3,-52]]);}
      }
      break;
    }
    case 'head':
      pol(2,solid,[[-12,-2],[-14,-9],[-8,-17],[-1,-19],[8,-16],[11,-8],[9,-2]]);
      rec(0,edge,-9,-10,5,3);rec(1,.80,1,-11,4,3);rec(3,.55,-8,-16,10,2);
      stroke(1,.82,[[4,-16],[0,-13],[1,-10],[-2,-7]],1);
      rec(0,.61,-4,-4,9,1);
      break;
    case 'bones': {
      const lean=theme==='gel'?-3:theme==='mines'?2:theme==='cripta'?4:0;
      const shift=(x:number)=>x+lean;
      pol(0,.73,[[-22,-1],[-20,-19],[-18,-35],[-10,-37],[-4,-29],[0,-13],[11,-6],[24,-3],[25,0],[-24,0]]);
      pol(2,.82,[[shift(-16),-27],[shift(-16),-33],[shift(-13),-36],[shift(-8),-37],[shift(-4),-35],[shift(-2),-31],[shift(-3),-27],[shift(-6),-25],[shift(-6),-22],[shift(-12),-22],[shift(-14),-25]]);
      rec(0,.92,shift(-13),-31,3,3);rec(0,.92,shift(-7),-31,2,3);
      rec(1,.90,shift(-10),-26,3,1);rec(3,.70,shift(-13),-35,3,1);
      stroke(3,.58,[[shift(-14),-34],[shift(-11),-36],[shift(-8),-36]],1);
      rec(0,.79,shift(-9),-27,1,1);
      rec(3,.63,shift(-12),-23,5,1);
      stroke(2,.79,[[shift(-10),-22],[-10,-18],[-9,-14],[-9,-9],[-6,-6]],2);
      for(let j=0;j<4;j++)stroke(2,.69,[[-14+j,-19+j*3],[-9,-20+j*3],[-3-j*.5,-16+j*3],[-7,-15+j*3]],1);
      stroke(2,.76,[[-8,-7],[1,-12],[4,-10],[7,-5],[16,-3]],2);
      stroke(3,.47,[[-9,-5],[0,-7],[8,-3],[21,-2]],1);
      stroke(2,.69,[[-14,-19],[-19,-12],[-15,-8],[-13,-4]],2);
      if(theme==='mines'||theme==='fortalesa'){
        pol(1,.88,[[shift(-17),-31],[shift(-15),-36],[shift(-12),-39],[shift(-7),-40],[shift(-2),-36],[shift(-1),-33]]);
        rec(2,.66,shift(-18),-34,18,2);rec(3,.44,shift(-13),-37,3,1);
      }else if(theme==='gel'||theme==='panta'){
        pol(1,.76,[[-14,-23],[-8,-20],[-5,-14],[-6,-8],[-13,-15],[-17,-20]]);
        stroke(2,.61,[[-15,-22],[-10,-21],[-8,-16]],1);
      }
      break;
    }
    case 'pack':
      block(-11,-17,21,17);rec(2,.70,-10,-15,18,6);rec(0,.79,1,-15,3,13);rec(3,edge,2,-9,4,3);
      pol(2,.63,[[4,-1],[10,-6],[19,-5],[20,0]]);
      break;
    case 'boat':
      pol(0,.82,[[-26,-18],[-16,-14],[17,-14],[27,-19],[24,-10],[13,-3],[-16,-3],[-24,-8]]);
      pol(1,.90,[[-23,-15],[-10,-11],[13,-11],[25,-16],[21,-10],[13,-5],[-14,-5],[-21,-9]]);
      stroke(2,.73,[[-23,-15],[-10,-11],[13,-11],[25,-16]],2);
      stroke(2,.48,[[-17,-9],[-5,-7],[9,-7],[20,-10]],1);
      rec(0,.72,-7,-13,4,7);rec(0,.72,10,-12,4,6);
      break;
    case 'cart':
      pol(0,.86,[[-23,-21],[24,-22],[20,-7],[13,-4],[-16,-4],[-22,-9]]);
      pol(1,.93,[[-21,-19],[22,-20],[17,-9],[11,-6],[-15,-6]]);
      stroke(2,.76,[[-21,-20],[3,-17],[22,-20]],2);
      stroke(0,.59,[[-16,-14],[13,-13],[19,-15]],1);
      for(const q of [-14,-3,8,17]){rec(2,.46,q,-15,2,7);rec(0,.58,q+1,-16,1,7);}
      rec(0,.85,-15,-6,32,3);
      for(const v of [-10,12]){
        pol(0,.88,[[v-5,-7],[v-3,-10],[v+3,-10],[v+5,-6],[v+4,-3],[v+1,-1],[v-3,-2]]);
        rec(2,.67,v-2,-7,4,3);
        rec(1,.85,v-1,-6,2,2);
        rec(3,.57,v-3,-8,2,1);
      }
      if(theme==='cristall'){
        pol(2,.73,[[-14,-20],[-8,-29],[-1,-25],[1,-18]]);
        stroke(3,.52,[[-8,-29],[-6,-22]],1);
      }
      break;
    case 'gear':
      pol(1,.86,[[-12,-2],[-15,-9],[-13,-19],[-7,-21],[-5,-24],[4,-24],[6,-21],[14,-18],[15,-9],[10,-2]]);
      stroke(2,.77,[[-11,-9],[-9,-17],[-3,-20],[6,-18],[11,-13]],3);
      for(const [x,y] of [[-11,-15],[-7,-23],[5,-23],[11,-17],[11,-5],[-10,-5]]) {
        rec(1,.8,x-2,y,4,3);rec(2,.42,x-1,y,2,1);
      }
      rec(0,.85,-5,-16,10,10);rec(2,edge,-2,-13,4,4);
      stroke(1,.77,[[-11,-11],[-1,-12],[4,-17]],1);
      break;
    case 'rubble':
      for(let i=0;i<4;i++){const u=(i-2)*9,v=3+((scene.wear+i*3)%7);
        pol(i%2+1,solid,[[u-4,0],[u-5,-v*.5],[u,-v],[u+5,-v*.7],[u+7,0]]);
        rec(2,.51,u,-v,3,1);}
      break;
    case 'roots':
      for(let j=0;j<3;j++){const v=j*5-6;stroke(1,.79,[[v,-28],[v+2,-17],[v-2,-11],[v+5+j,-2]],4);
        stroke(2,.72,[[v,-27],[v+2,-17],[v-2,-11],[v+5+j,-2]]);}
      break;
    case 'frost':
      for(let j=0;j<4;j++){
        const u=(j-1.6)*9,y=-(j%2?20:12)-scene.wear*2;
        pol(1,.77,[[u-11,0],[u-10,y+9],[u-5,y+5],[u,y],[u+8,y+7],[u+11,0]]);
        stroke(3,.44,[[u-8,y+9],[u-5,y+5],[u,y],[u+6,y+6]],1);
        stroke(0,.52,[[u-3,y+6],[u+1,y+10],[u-2,y+14],[u+2,-1]],1);
      }
      break;
    case 'crystal':
      for(let j=0;j<3;j++){
        const u=(j-1)*11,L=(j===1?32:19)+scene.wear*2;
        pol(1,.88,[[u-10,0],[u-7,-L+7],[u,-L],[u+7,-L+10],[u+10,0]]);
        pol(2,.73,[[u-2,0],[u,-L+1],[u+6,-L+10],[u+8,0]]);
        pol(0,.42,[[u-9,-1],[u-6,-L+10],[u,-L],[u-3,-L+14],[u-2,-1]]);
        stroke(3,.51,[[u,-L+2],[u+3,-L+11],[u+3,-7]],1);
        rec(3,.57,u+2,-L+9,2,8);
      }
      break;
    case 'water':
      pol(2,.36,[[-31,-1],[-28,-4],[-12,-7],[19,-6],[32,-2],[29,0],[-27,0]]);
      rec(3,.48,-19,-4,16,1);rec(2,.63,8,-2,18,1);
      break;
    case 'vessel':
      pol(1,.89,[[-8,-24],[8,-24],[8,-20],[5,-19],[12,-12],[10,-3],[4,0],[-6,0],[-11,-5],[-11,-12],[-6,-20],[-8,-21]]);
      rec(2,.75,-8,-24,16,2);rec(0,.78,-6,-23,12,1);
      stroke(2,.48,[[-6,-19],[-9,-13],[-9,-6],[-6,-3]],1);
      pol(0,.36,[[5,-16],[11,-12],[10,-5],[4,0],[2,-3],[6,-8]]);
      rec(3,.43,-8,-10,2,5);rec(0,.59,0,-12,7,1);
      if(theme==='cripta')stroke(2,.60,[[-8,-10],[-3,-7],[5,-8],[9,-11]],1);
      else if(theme==='tron')stroke(3,.44,[[-7,-12],[-4,-13],[1,-11],[5,-13],[8,-11]],1);
      break;
    case 'reeds':
      for(let j=0;j<5;j++)stroke(2,.64,[[j*4-8,0],[j*3-9,-8],[j*4-15,-15-(j%2)*7]],1);
      break;
    case 'plaque':
      pol(1,.87,[[-15,-3],[-15,-25],[-10,-29],[11,-29],[15,-25],[14,-3],[0,0]]);
      stroke(2,.74,[[-11,-9],[-11,-25],[9,-25],[11,-15],[7,-10]],2);
      stroke(3,.53,[[-7,-18],[-3,-20],[2,-17],[5,-21]],2);
      break;
    case 'grate':
      for(let i=-16;i<=17;i+=8){
        if(i===8&&scene.wear!==0){
          pol(0,.91,[[i-1,-46],[i+3,-46],[i+3,-24],[i-2,-11],[i-5,-11],[i-1,-25]]);
          stroke(2,.74,[[i,-44],[i,-24],[i-4,-13]],1);
        }else{
          rec(0,.88,i,-47+(i%3)*2,4,44);
          rec(2,.74,i,-44,1,39);
          rec(3,.54,i,-42,1,7);
        }
      }
      block(-20,-39,41,4);block(-20,-17,41,4);
      for(const pin of [-16,-8,0,8,16]){
        rec(3,.59,pin,-38,2,1);rec(2,.52,pin,-16,2,1);
      }
      break;
    case 'oar':
      stroke(2,.83,[[-24,-2],[-14,-4],[7,-15],[16,-21]],3);
      pol(1,.82,[[11,-16],[16,-23],[26,-26],[24,-22],[14,-17]]);
      break;
  }
}

export class BackgroundStories{
  readonly g:G;readonly movement:G;
  readonly spots:ScenePlacement[];
  private shown:ScenePlacement[]=[];
  private key='';
  private frame=-1;
  private readonly set:DecorSet|undefined;
  private readonly theme:string;
  private readonly contact=new WeakMap<ScenePlacement,{feet:Contact;set:DecorSet}>();
  constructor(scene:Phaser.Scene,r:MapView&ContactMap,doors:PortalSetting[],footprints:readonly SceneryFootprint[]=[],placed?:ScenePlacement[]){
    this.g=scene.add.graphics().setDepth(-8.80);
    this.movement=scene.add.graphics().setDepth(-8.79);
    this.spots=placed??placeStoryScenery(r,doors,footprints);this.set=biomeDecor[r.theme];this.theme=r.theme;
    if(this.set)for(const p of this.spots){
      const feet=sceneryContact(r,p.x,p.y,'floor');
      this.contact.set(p,{feet,set:{art:this.set.art,ink:contactInks(this.set.ink,feet)}});
    }
  }
  draw(left:number,top:number,time:number){
    const set=this.set;if(!set)return;
    const key=Math.floor(left/32)+':'+Math.floor(top/32);
    if(key!==this.key){
      this.key=key;this.g.clear();this.frame=-1;this.shown=visibleStoryScenery(this.spots,left,top);
      for(const p of this.shown){
        const c=this.contact.get(p);
        if(c)for(const [kind,x,k,raise=0] of p.scene.props){
          if(raise!==0||['chain','flag','water','beam','grate'].includes(kind))continue;
          const center=p.x+(p.flip?-x:x)*p.size;
          if(kind==='arch'||kind==='bridge'){
            for(const sign of [-1,1])paintContact(this.g,c.feet,center+sign*(kind==='bridge'?29:34)*k*p.size,9,.70);
          }else{
            const w=kind==='wall'?25:kind==='pier'?10:13;
            paintContact(this.g,c.feet,center,Math.min(24,w*k*p.size),.69);
          }
        }
        for(const prop of p.scene.props)if(prop[0]!=='chain')
          paintSceneProp(this.g,prop,p,c?.set??set,0,this.theme);
      }
    }
    const frame=prefs.reduceMotion?0:Math.floor(time*10)+1;
    if(frame===this.frame)return;
    this.frame=frame;this.movement.clear();
    for(const p of this.shown)for(const prop of p.scene.props)
      if(prop[0]==='chain')paintSceneProp(this.movement,prop,p,this.contact.get(p)?.set??set,frame===0?0:2*Math.sin(frame*.092+p.wear),this.theme);
  }
}
