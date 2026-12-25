import {SMALL_GAP,type ScenerySpacing} from './scenery-spacing';
import {pixelSilhouette,readableRelief} from './decor-readability';
import {contactInks,paintContact,sceneryContact,type Contact,type ContactMap} from './scenery-contact';
import {sculptPixels} from './scenery-craft';
import {stoneMix} from './world-material';
import type Phaser from 'phaser';
import {TILE,type Region} from '../world/region';
import {inSecret} from '../world/secret-room';
import {biomeDecor,type DecorArt,type DecorSide,type DecorSet} from './biome-decor-art';
import type {PortalSetting} from './living-scenery';

type DecorMap=Pick<Region,'grid'|'theme'|'w'|'h'|'seed'|'secrets'|'features'|'events'|'exterior'|'gallery'|'objects'|'lifts'>;
export type DecorPoint={tx:number;ty:number;x:number;y:number;side:DecorSide;art:DecorArt;flip:boolean};
type Site=Omit<DecorPoint,'art'|'flip'>&{rank:number};
const hash=(x:number,y:number,n:number)=>(Math.imul(x+123,73856093)^Math.imul(y+319,19349663)^Math.imul(n,83492791))>>>0;
export const DECOR_DEPTH=-8.73;

export function placeBiomeDecor(r:DecorMap&ContactMap,doors:PortalSetting[]=[],existingRoof:readonly {x:number;y:number}[]=[],spacing?:ScenerySpacing):DecorPoint[]{
  const set=biomeDecor[r.theme];
  if(!set)return [];
  const near=[...(r.objects??[]),...(r.features??[]),...(r.events??[]),...doors];
  const open=(x:number,y:number)=>r.grid[y]?.[x]==='.'&&!r.secrets.some(s=>inSecret(s,x,y));
  const result:DecorPoint[]=[];
  for(const side of ['floor','roof'] as const){
    const floor=side==='floor',choices=set.art.filter(a=>a.side===side);
    const candidates:Site[]=[];
    for(let ty=2;ty<r.h-3;ty++)for(let tx=1;tx<r.w-1;tx++){
      // Nothing is painted on traversable one-way platforms or in tight shafts.
      // Both the crop footprint and the interior behind it must fit the room.
      if(r.grid[ty]?.[tx]!=='#')continue;
      if(r.exterior&&tx>=r.exterior[0]-1&&tx<=r.exterior[1]+1)continue;
      if(![-1,0,1].every(dx=>[1,2].every(k=>open(tx+dx,ty+(floor?-k:k)))))continue;
      if(floor&&(r.grid[ty][tx-1]!=='#'||r.grid[ty][tx+1]!=='#'))continue;
      if(r.gallery&&tx>=r.gallery.lo-1&&tx<=r.gallery.hi+1&&Math.abs(r.gallery.floor-ty)<4)continue;
      const x=tx*TILE+TILE/2,y=(ty+(floor?0:1))*TILE;
      if(near.some(o=>Math.abs(o.x-x)<(floor?48:53)&&Math.abs(o.y-y)<(floor?44:108))
        ||r.lifts.some(l=>Math.abs(l.x-tx)<=1&&ty>=l.high-1&&ty<=l.low+1)
        ||(!floor&&existingRoof.some(a=>Math.abs(a.x-x)<62&&Math.abs(a.y-y)<32)))continue;
      const rank=hash(tx,ty,r.seed+(floor?8:71));
      candidates.push({tx,ty,x,y,side,rank});
    }
    const selected:Site[]=[];
    // Coordinate order gives reproducible placements. A hash breaks up repetition
    // without calling RNG used by generation, loot, enemies or saves.
    const bounds=(s:Site)=>({left:s.x-20,right:s.x+20,top:floor?s.y-26:s.y-2,bottom:floor?s.y:s.y+26});
    const levels=new Map(candidates.map(s=>[s,spacing?.density(bounds(s))??0]));
    candidates.sort((a,b)=>levels.get(a)!-levels.get(b)!||a.rank-b.rank);
    const tileGap=floor?2:5;
    const occupied=new Set<number>();
    for(const s of candidates){
      let close=false;
      for(let dy=-1;dy<=1&&!close;dy++)for(let dx=-tileGap;dx<=tileGap;dx++){
        const xx=s.tx+dx;
        if(xx>=0&&xx<r.w&&occupied.has((s.ty+dy)*r.w+xx)){close=true;break;}
      }
      if(close)continue;
      if(spacing&&!spacing.addAccent(bounds(s),floor?.8:.9,SMALL_GAP))continue;
      selected.push(s);occupied.add(s.ty*r.w+s.tx);
    }
    selected.sort((a,b)=>a.tx-b.tx||a.ty-b.ty);
    selected.forEach((s,i)=>{
      const art=choices[(i+(r.seed%choices.length))%choices.length];
      result.push({tx:s.tx,ty:s.ty,x:s.x,y:s.y,side,art,flip:!!(s.rank&8)});
    });
  }
  return result;
}

const surfaceTypes:Record<string,readonly string[]>={
  coves:['Còdols apilats','Bassa de degoteig','Bolets baixos','Molsa sobre llosa'],
  mines:['Bocins de veta de coure','Runa de carbó'],
  panta:['Joncs plegats','Llot amb bassal','Falguera baixa','Fullaraca humida','Bolets en ventall'],
  gel:['Crosta de neu','Bassal glaçat','Còdols gebrats','Neu entre esquerdes'],
  cristall:['Polsim de mica','Drusa de quars','Franja de sal mineral'],
  tron:['Maons amb heura','Gres de mosaic'],
  fortalesa:['Bocins de maçoneria','Corda enrotllada'],
  cripta:['Vetes de sal','Pedres amb marques','Restes de ciris'],
};
export function decorInWall(theme:string,p:DecorPoint){
  return p.side==='floor'&&!(surfaceTypes[theme]??[]).includes(p.art.name);
}

export const TILE_BUCKET=32, FLOOR_CAP=12, ROOF_CAP=5;
export function visibleBiomeDecor(spots:readonly DecorPoint[],cx:number,cy:number){
  const left=Math.floor(cx/TILE_BUCKET)*TILE_BUCKET,top=Math.floor(cy/TILE_BUCKET)*TILE_BUCKET;
  const near=spots.filter(p=>p.x>=left-34&&p.x<=left+674&&p.y>=top-34&&p.y<=top+426);
  return (['floor','roof'] as const).flatMap(side=>near.filter(p=>p.side===side)
    .sort((a,b)=>Math.abs(a.x-left-320)+Math.abs(a.y-top-180)-Math.abs(b.x-left-320)-Math.abs(b.y-top-180))
    .slice(0,side==='floor'?FLOOR_CAP:ROOF_CAP));
}

/** Pixel dressing on the render layer only. No bodies, probes, hotspots,
 * map markers, environmental lights or state. Static between camera buckets. */
export class BiomeFloorDetail{
  readonly g:Phaser.GameObjects.Graphics;
  private readonly spots:DecorPoint[];
  private readonly set:DecorSet|undefined;
  private readonly theme:string;
  private readonly crafted=new WeakMap<DecorArt,string[]>();
  private readonly outlines=new WeakMap<DecorArt,ReturnType<typeof pixelSilhouette>>();
  private readonly contacts=new WeakMap<DecorPoint,Contact>();
  private bucketX=NaN;
  private bucketY=NaN;
  constructor(scene:Phaser.Scene,r:DecorMap&ContactMap,doors:PortalSetting[],existingRoof:readonly {x:number;y:number}[],spacing?:ScenerySpacing){
    this.g=scene.add.graphics().setDepth(DECOR_DEPTH);
    this.spots=placeBiomeDecor(r,doors,existingRoof,spacing);
    this.set=biomeDecor[r.theme];this.theme=r.theme;
    for(const p of this.spots)this.contacts.set(p,sceneryContact(r,p.x,p.y,p.side));
  }
  draw(left:number,top:number){
    const bx=Math.floor(left/TILE_BUCKET),by=Math.floor(top/TILE_BUCKET);
    if(bx===this.bucketX&&by===this.bucketY)return;
    this.bucketX=bx;this.bucketY=by;
    this.g.clear();
    if(!this.set)return;
    for(const p of visibleBiomeDecor(this.spots,left,top))if(!decorInWall(this.theme,p))this.paint(p,this.set);
  }
  drawInlaid(g:Phaser.GameObjects.Graphics,left:number,top:number){
    const set=this.set;if(!set)return;
    for(const p of visibleBiomeDecor(this.spots,left,top))if(decorInWall(this.theme,p))this.paint(p,set,g,true);
  }
  private paint(p:DecorPoint,set:DecorSet,g=this.g,inlaid=false){
    const {art,x,y,flip}=p;
    let rows=this.crafted.get(art);
    if(!rows){rows=sculptPixels(art);this.crafted.set(art,rows);}
    const floor=p.side==='floor',s=1;
    const contact=this.contacts.get(p);
    const raw=contact?contactInks(set.ink,contact):set.ink;
    const pocket=contact?(inlaid?stoneMix(contact.palette.shade,contact.palette.wall,.45):contact.palette.wall):0x27323a;
    const ink=readableRelief(raw,pocket,this.theme,floor&&!inlaid?'reeds':undefined);
    const colors=[ink[0],stoneMix(ink[0],ink[1],.68),ink[1],ink[2],ink[3]];
    const height=rows.length*s;
    const count=Math.max(...rows.map(r=>r.length));
    const offX=x-Math.floor(count*s/2),offY=floor?y-height-(inlaid?5:1):y;
    if(inlaid&&contact){
      const {palette}=contact,a=offX-3,wide=count+6;
      // This low cavity is painted into the same depth as the wall.
      // A chipped contact shadow rather than a rectangular card behind the detail.
      const rise=y-offY,fade=rise*.28;
      g.fillStyle(pocket,.48).fillPoints([
        {x:a,y:y-3},{x:a+2,y:offY+fade},{x:a+6,y:offY+2},{x:a+wide-7,y:offY},
        {x:a+wide-3,y:offY+fade},{x:a+wide,y:y-4},{x:a+wide-7,y:y-2}
      ],true);
      paintContact(g,contact,x,Math.min(18,count/2+5),.69);
      g.fillStyle(palette.edge,.33).fillRect(a+4,y-5,Math.min(wide-8,8),1)
        .fillRect(a+wide-9,y-4,5,1);
    }
    if(contact&&!inlaid&&floor&&(this.theme==='panta'||this.theme==='coves'||this.theme==='tron')&&contact.key%3===0){
      const u=x+(flip?-1:1)*(Math.ceil(count/2)+4);
      if(u-3>=contact.left&&u+5<=contact.right){
        g.fillStyle(0x334834,.78).fillRect(u-2,y-2,7,2)
          .fillStyle(0x6a8458,.74).fillRect(u,y-7,1,6).fillRect(u+2,y-5,1,4).fillRect(u-2,y-4,2,1)
          .fillStyle(0x90a574,.50).fillRect(u+1,y-6,1,2).fillRect(u+3,y-5,1,2);
      }
    }
    if(contact&&!inlaid)paintContact(g,contact,x,Math.min(floor?19:12,count/2+(floor?6:1)),floor?.8:.68);
    if(floor&&!inlaid)g.fillStyle(ink[0],.44).fillRect(offX+2,y-2,count-4,2);
    else if(!inlaid)g.fillStyle(ink[0],.48).fillRect(x-3,y,6,2);
    let marks=this.outlines.get(art);
    if(!marks){marks=pixelSilhouette(rows);this.outlines.set(art,marks);}
    const pixelX=(u:number)=>offX+(flip?count-1-u:u);
    for(const k of marks.outline)if(offY+k.y<y||!floor)
      g.fillStyle(ink[0],.72).fillRect(pixelX(k.x),offY+k.y,1,1);
    for(let j=0;j<rows.length;j++){
      const row=rows[j].padEnd(count,'.');
      for(let k=0;k<count;){
        const c=row[k];let next=k+1;
        while(next<count&&row[next]===c)next++;
        if(c!=='.'){
          const i=+c-1;
          g.fillStyle(colors[i],[.74,.81,.90,.89,.83][i])
            .fillRect(offX+(flip?count-next:k)*s,offY+j*s,(next-k)*s,s);
        }
        k=next;
      }
    }
    for(const k of marks.rim)
      g.fillStyle(ink[3],.38).fillRect(pixelX(k.x),offY+k.y,1,1);
  }
}
