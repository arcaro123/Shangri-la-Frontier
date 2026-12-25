import {sceneryOverlaps,SCENERY_GAP,type ScenerySpacing} from './scenery-spacing';
import {ageSupportingProp} from './scene-material';
import {engraveRelief} from './scene-engraving';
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
export type {SceneryFootprint} from './scenery-spacing';
import type {SceneryFootprint} from './scenery-spacing';
export function storyFootprint(p:{x:number;y:number;size:number}):SceneryFootprint{
  const extent=Math.ceil(57*p.size)+5,height=Math.ceil(71*p.size)+4;
  return {left:p.x-extent,right:p.x+extent,top:p.y-height,bottom:p.y};
}
export function collidesWithArchitecture(p:{x:number;y:number;size:number},d:SceneryFootprint){
  // Conservative envelope around the full painted composition and its footing.
  return sceneryOverlaps(storyFootprint(p),d,2);
}
const hash=(x:number,y:number,n:number)=>(Math.imul(x+599,73856093)^Math.imul(y+71,19349663)^Math.imul(n+23,83492791))>>>0;

/** Ground footprint and headroom are verified against the real room grid. */
export function placeStoryScenery(r:MapView,doors:PortalSetting[]=[], footprints:readonly SceneryFootprint[]=[],spacing?:ScenerySpacing):ScenePlacement[]{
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
        const box=storyFootprint(trial);
        if(spacing&&!spacing.clear(box)||footprints.some(d=>sceneryOverlaps(box,d,spacing?SCENERY_GAP:2)))continue;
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
  const solid=.81,edge=.56;
  const pen={rec,pol,stroke};
  const block=(l:number,t:number,w:number,h:number)=>{
    rec(0,.79,l-1,t+1,w+2,h);rec(1,solid,l,t,w,h);
    pol(0,.34,[[l+w-3,t+1],[l+w,t],[l+w,t+h],[l+w-3,t+h-1]]);
    rec(2,edge,l+1,t,w-1,1);
    panelGrain(pen,theme,l,t,w,h,scene.wear);
  };
  if(engraveRelief(kind,pen,{theme,wear:scene.wear,sway}))return;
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
      for(const [i,[x,y]] of craft(theme).rim.entries()){
        if(i===0||i===craft(theme).rim.length-1)continue;
        rec(0,.63,x-3,y+1,3,2);
        rec(3,.39,x-3,y-3,3,1);
        if(i%3===scene.wear)stroke(1,.72,[[x-3,y-2],[x-1,y],[x-2,y+4]],1);
      }
      break;
    case 'wall':
      for(let row=0;row<5;row++)for(let col=0;col<4-row%2;col++){
        if(row>=3&&(col===3||((row+col+scene.wear)%5===0)))continue;
        const u=-37+col*18+(row%2)*6,v=-((row+1)*9);
        block(u,v,17,8);if((row+col+scene.wear)%3===1)rec(0,.58,u+4,v+3,7,2);
        if((row*3+col+scene.wear)%4===0){
          pol(2,.45,[[u+1,v+2],[u+11,v+1],[u+9,v+3],[u+3,v+4]]);
          stroke(0,.63,[[u+14,v+2],[u+10,v+4],[u+13,v+6]],1);
        }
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
      stroke(0,.70,[[-13,-20],[-4,-14],[-8,-8],[-1,-3]],1);
      for(let j=0;j<5;j++){
        const x=-32+j*10,y=-40+j*8;
        rec(0,.66,x+2,y+2,8,2);rec(3,.43,x+2,y,4,1);
        if((j+scene.wear)%2)rec(0,.74,x+7,y,2,2);
      }
      break;
    case 'beam':
      pol(0,.91,[[-32,-4],[29,-4],[35,-1],[27,4],[-28,4]]);
      stroke(2,edge,[[-29,-3],[9,-3],[10,-2],[27,-2]],2);
      stroke(2,.55,[[-26,0],[-13,-1],[3,0],[12,-1],[22,0]],1);
      for(const q of [-23,21]){rec(0,.76,q,-4,3,7);rec(3,.55,q+1,-2,1,1);}
      break;
    case 'pack':
      pol(0,.92,[[-12,-1],[-13,-11],[-8,-18],[4,-19],[10,-15],[12,-5],[8,0]]);
      pol(2,.83,[[-11,-2],[-11,-11],[-7,-16],[4,-17],[9,-14],[10,-5],[7,-2]]);
      pol(1,.90,[[2,-17],[9,-14],[10,-5],[7,-2],[2,-3]]);
      stroke(3,.68,[[-9,-12],[-7,-15],[-1,-15]],1);
      rec(0,.84,0,-15,2,12);rec(3,edge,1,-9,3,3);
      pol(2,.63,[[4,-1],[10,-6],[19,-5],[20,0]]);
      rec(0,.62,13,-4,4,1);
      break;
    case 'rubble':
      for(let i=0;i<4;i++){const u=(i-2)*9,v=3+((scene.wear+i*3)%7);
        pol(i%2+1,solid,[[u-4,0],[u-5,-v*.5],[u,-v],[u+5,-v*.7],[u+7,0]]);
        rec(2,.60,u,-v,3,1);rec(0,.51,u+2,-v+2,2,1);}
      break;
    case 'roots':
      for(let j=0;j<3;j++){const v=j*5-6;stroke(1,.79,[[v,-28],[v+2,-17],[v-2,-11],[v+5+j,-2]],4);
        stroke(2,.72,[[v,-27],[v+2,-17],[v-2,-11],[v+5+j,-2]]);}
      break;
    case 'water':
      pol(2,.36,[[-31,-1],[-28,-4],[-12,-7],[19,-6],[32,-2],[29,0],[-27,0]]);
      rec(3,.48,-19,-4,16,1);rec(2,.63,8,-2,18,1);
      break;
    case 'reeds':
      for(let j=0;j<5;j++)stroke(2,.64,[[j*4-8,0],[j*3-9,-8],[j*4-15,-15-(j%2)*7]],1);
      break;
    case 'plaque':
      pol(1,.87,[[-15,-3],[-15,-25],[-10,-29],[11,-29],[15,-25],[14,-3],[0,0]]);
      stroke(2,.74,[[-11,-9],[-11,-25],[9,-25],[11,-15],[7,-10]],2);
      stroke(3,.53,[[-7,-18],[-3,-20],[2,-17],[5,-21]],2);
      break;
    case 'oar':
      stroke(2,.83,[[-24,-2],[-14,-4],[7,-15],[16,-21]],3);
      pol(1,.82,[[11,-16],[16,-23],[26,-26],[24,-22],[14,-17]]);
      break;
  }
  ageSupportingProp(kind,pen,theme,scene.wear);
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
