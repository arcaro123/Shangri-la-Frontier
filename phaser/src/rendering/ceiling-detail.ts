import type {ScenerySpacing} from './scenery-spacing';
import {contactInks,paintContact,sceneryContact,type Contact,type ContactMap} from './scenery-contact';
import type Phaser from 'phaser';
import {TILE,type Region} from '../world/region';
import {prefs} from '../ui/preferences';
import {inSecret} from '../world/secret-room';
import type {PortalSetting} from './living-scenery';

type RoofMap=Pick<Region,'grid'|'w'|'h'|'theme'|'secrets'|'exterior'|'features'|'events'|'gallery'>;
type Motif='stone'|'chain'|'roots'|'frost'|'crystal'|'banner'|'vault';
type RoofDetail={tx:number;ty:number;x:number;y:number;seed:number;motif:Motif};
const themes:Record<string,[Motif,number,number,number]>={
  coves:['stone',0x101b23,0x40525e,0x6e8c92],
  mines:['chain',0x1e1a20,0x735743,0xba8d59],
  panta:['roots',0x14251f,0x3e5945,0x718859],
  gel:['frost',0x102b3e,0x43768f,0x87b7c8],
  cristall:['crystal',0x23203d,0x62538b,0xa38bbe],
  tron:['banner',0x241d2c,0x704654,0xb78772],
  fortalesa:['banner',0x20212b,0x664a4e,0xa88a6b],
  cripta:['vault',0x211c2b,0x58475f,0x948097],
};
export const CEILING_VIEW_CAP=9;
export function ceilingDetails(r:RoofMap,doors:PortalSetting[]=[],spacing?:ScenerySpacing):RoofDetail[]{
  const open=(x:number,y:number)=>r.grid[y]?.[x]==='.';
  const inside=(x:number)=>!(r.exterior&&x>=r.exterior[0]-1&&x<r.exterior[1]+1);
  const avoid=[...(r.features??[]),...(r.events??[]),...doors];
  const result:RoofDetail[]=[];
  for(let ty=1;ty<r.h-3;ty++)for(let tx=1;tx<r.w-1;tx++){
    if(!inside(tx-1)||!inside(tx+1)||r.grid[ty-1]?.[tx]!=='#')continue;
    const seed=(Math.imul(tx+17,73856093)^Math.imul(ty+13,19349663))>>>0;
    // Keep broad stretches quiet and require a real, clear roof and jump lane.
    if(seed%8>1||![-1,0,1].every(dx=>[0,1,2].every(dy=>open(tx+dx,ty+dy)&&!r.secrets.some(s=>inSecret(s,tx+dx,ty+dy)))))continue;
    const x=tx*TILE+TILE/2,y=ty*TILE;
    if(avoid.some(f=>Math.abs(f.x-x)<72&&Math.abs(f.y-y)<155)
      ||(r.gallery&&tx>=r.gallery.lo-1&&tx<=r.gallery.hi&&Math.abs(r.gallery.floor-ty)<6)
      ||result.some(p=>Math.abs(p.tx-tx)<4&&Math.abs(p.ty-ty)<3))continue;
    if(spacing&&!spacing.addAccent({left:x-30,right:x+30,top:y-2,bottom:y+62},1.15))continue;
    result.push({tx,ty,x,y,seed,motif:(themes[r.theme]??themes.coves)[0]});
  }
  return result;
}

/** Render-only dressing. Always behind platforms, portals and actors. */
export class CeilingScenery{
  readonly g:Phaser.GameObjects.Graphics;
  private readonly spots:RoofDetail[];
  private readonly tone:[Motif,number,number,number];
  private readonly contacts=new WeakMap<RoofDetail,Contact>();
  constructor(scene:Phaser.Scene,r:RoofMap&ContactMap,doors:PortalSetting[],spots?:RoofDetail[]){
    this.g=scene.add.graphics().setDepth(-8.71);
    this.spots=spots??ceilingDetails(r,doors);
    this.tone=themes[r.theme]??themes.coves;
    for(const p of this.spots)this.contacts.set(p,sceneryContact(r,p.x,p.y,'roof'));
  }
  draw(left:number,top:number,time:number){
    const t=prefs.reduceMotion?0:time;
    this.g.clear();
    let shown=0;
    for(const s of this.spots){
      if(s.x+26<left||s.x-26>left+640||s.y+56<top||s.y>top+360)continue;
      this.paint(s,t,!prefs.reduceMotion);
      if(++shown===CEILING_VIEW_CAP)break;
    }
  }
  private paint(s:RoofDetail,t:number,moving:boolean){
    const {g}=this,{x,y,seed,motif}=s,[,dark,body,lip]=this.tone;
    const c=this.contacts.get(s);
    const [shade,base,edge]=c?contactInks([dark,body,lip,lip],c):[dark,body,lip];
    if(c)paintContact(g,c,x,motif==='chain'||motif==='banner'||motif==='vault'?13:24,.62);
    const sway=Math.round(3*Math.sin(t*.89+seed%71));
    const rect=(dx:number,dy:number,w:number,h:number)=>g.fillRect(x+dx,y+dy,w,h);
    const poly=(pts:[number,number][])=>g.fillPoints(pts.map(([dx,dy])=>({x:x+dx,y:y+dy})),true);
    if(motif==='stone'||motif==='frost'||motif==='crystal'){
      for(let i=0;i<3;i++){
        const d=(i-1)*12,L=13+((seed>>>(i*4))%18),w=i===1?10:7;
        g.fillStyle(shade,.74);
        poly([[d-w,0],[d+w,0],[d+w-2,7],[d+4,10],[d+1,L],[d-3,L-5],[d-4,9]]);
        g.fillStyle(base,.80);
        poly([[d-w+3,0],[d+w-1,0],[d+4,9],[d+1,L-2],[d-1,11]]);
        g.fillStyle(edge,motif==='stone'?.27:.49);
        rect(d+1,2,2,7);rect(d+1,10,1,Math.max(3,L-15));
        if(motif==='crystal'){
          g.fillStyle(edge,.49);poly([[d-4,4],[d-2,0],[d+3,6],[d+1,L-2]]);
        }
        if(moving&&motif!=='stone'&&Math.sin(t*1.12+i+seed%37)>.88){
          g.fillStyle(edge,.72);rect(d+1,L-4,2,2);
        }
      }
      return;
    }
    if(motif==='roots'){
      for(let i=0;i<4;i++){
        const d=(i-1)*10,L=21+(seed>>>(i*4))%29,k=sway*(i%2?1:-1);
        g.fillStyle(shade,.82);
        poly([[d-4,0],[d+5,0],[d+4,9],[d+k+4,19],[d+k+1,L],[d+k-2,L-8],[d-2,11]]);
        g.fillStyle(base,.88);
        poly([[d-2,0],[d+3,0],[d+1,10],[d+k+2,19],[d+k,L-2],[d+k-1,17]]);
        g.fillStyle(edge,.57);rect(d+k+(i%2?2:-5),L-13,5,3);
      }
      return;
    }
    // Fixtures visually bolt to the underside rather than floating off a parallax sprite.
    g.fillStyle(shade,.91);rect(-12,0,24,7);
    g.fillStyle(base,.84);rect(-12,1,24,3);
    g.fillStyle(edge,.48);rect(-9,2,2,2);rect(7,2,2,2);
    if(motif==='banner'){
      const L=29+seed%14;
      g.fillStyle(shade,.79);
      poly([[-10,7],[11,7],[12+sway,L-2],[5+sway,L+4],[sway,L-2],[-8+sway,L+2]]);
      g.fillStyle(base,.82);
      poly([[-8,8],[9,8],[9+sway,L-3],[5+sway,L+1],[sway,L-5],[-7+sway,L-1]]);
      g.fillStyle(edge,.46);rect(-4,10,8,2);rect(-1,15,2,8);rect(-4,18,8,2);
      return;
    }
    const length=motif==='chain'?27+seed%18:19+seed%13;
    for(let i=7;i<length;i+=6){
      const offset=Math.round(sway*i/length);
      g.lineStyle(2,shade,.90).strokeRect(x+offset-3,y+i,5,6);
      g.fillStyle(edge,.48);rect(offset-2,i+1,2,3);
    }
    g.fillStyle(shade,.88);rect(sway-5,length,10,5);
    g.fillStyle(base,.91);rect(sway-4,length+1,8,2);
    if(motif==='vault'){
      g.fillStyle(edge,.44);rect(sway-3,length+4,6,3);rect(sway-2,length+7,4,2);
    }
  }
}
