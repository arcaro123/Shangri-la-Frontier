import {hasBiomeShape,TILE,type Point,type Region} from './region';
import {inSecret} from './secret-room';
import type {Expedition} from './expedition';
import {rememberGuildHoist} from '../narrative/iora-gallery';
import {hazardPlan,trackHeight,type BiomeHazard} from './biome-hazards';
import {keyName} from '../ui/preferences';

export type HoistState={open:boolean;seen:number};
export const closedHoist=():HoistState=>({open:false,seen:0});
const {abs}=Math;

/** Use a shaft that already connects the main tunnel to its gallery. The
 * guild lift is a shortcut, not a new tile, reward slot or mandatory route. */
export function guildHoist(r:Region,hazards?:readonly BiomeHazard[]):[Point,Point]|undefined{
  const g=r.gallery;
  if(r.id!==1||!hasBiomeShape(r.routeLayout)||!g||g.landings.length!==2)return;
  const tracks=(hazards??hazardPlan(r)).flatMap(o=>o.kind==='cart'&&o.track?[o.track]:[]);
  const clear=(col:number,row:number,deck=false)=>{
    for(let x=col-1;x<=col+1;x++){
      if(r.grid[row]?.[x]!=='#'&&(!deck||r.grid[row]?.[x]!=='='))return false;
      for(let y=row-3;y<row;y++)
        if(r.grid[y]?.[x]!=='.'||r.secrets.some(s=>inSecret(s,x,y)))return false;
    }
    const x=(col+.5)*TILE,y=row*TILE;
    const near=(o:{x:number;y:number},w=114,h=79)=>abs(x-o.x)<w&&abs(y-o.y)<h;
    if(r.objects.some(o=>((o.kind==='boss'||o.kind==='ambush')&&
      x>=(o.left??o.x)-96&&x<=(o.right??o.x)+96&&abs(o.y-y)<144)||
      (o.kind==='trap'?near(o,220,105):near(o))))return false;
    if(r.features?.some(o=>near(o))||r.events?.some(o=>near(o,165))||r.sites?.some(o=>near(o,150)))return false;
    if(r.lifts.some(o=>abs(o.x-x)<112&&y>=o.high-96&&y<=o.low+96))return false;
    if(tracks.some(t=>x>Math.min(t.start,t.end)-112&&x<Math.max(t.start,t.end)+112&&
      [-64,0,64].some(dx=>abs(trackHeight(t,x+dx)-y)<100)))return false;
    return true;
  };
  const entrySide=g.landings[0][0]*TILE<r.start[0]?1:0;
  for(const side of [entrySide,1-entrySide]){
    const [col,low]=g.landings[side],inward=side===0?1:-1;
    // Align the upper station with the shaft deck or its solid lip.
    for(const highOffset of [0,-inward,inward,4*inward]){
      const highX=col+highOffset;
      if(!clear(highX,g.floor,true))continue;
      for(const lowOffset of [0,inward,-inward,2*inward,-2*inward,3*inward,-3*inward,4*inward,-4*inward]){
        for(const row of [low,low-1,low+1]){
          const lowX=col+lowOffset;
          if(!clear(lowX,row))continue;
          // Don't allow a side tunnel or floor lip between the foot and shaft.
          if(Array.from({length:abs(lowOffset)+1},(_,i)=>col+Math.sign(lowOffset)*i).some(x=>
            [1,2].some(h=>!['.','='].includes(r.grid[row-h]?.[x]))))continue;
          return [[(lowX+.5)*TILE,row*TILE],[(highX+.5)*TILE,g.floor*TILE]];
        }
      }
    }
  }
}

function nearby(g:Expedition,p:Point,reach:number,height:number){
  const [x,y]=p,{p:a,tiles}=g.arena;
  return abs(a.cx-x)<=reach&&abs(a.y+a.h-y)<=height&&tiles.clear(a.cx,a.cy,x,y-28);
}
export function discoverHoist(g:Expedition){
  if(g.active||g.transit.riding||g.arena.p.hp<=0)return;
  g.hoist?.forEach((p,i)=>{if(nearby(g,p,104,57))g.hoistState.seen|=1<<i});
}
function nearHoist(g:Expedition){
  if(g.active||g.transit.riding||g.departure||!g.arena.p.ground||g.arena.p.roll>0||g.arena.p.hp<=0)return -1;
  return g.hoist?.findIndex(p=>nearby(g,p,43,17))??-1;
}
export function hoistPrompt(g:Expedition){
  const i=nearHoist(g);
  return i<0?'':keyName('KeyG')+'   '+(g.hoistState.open?(i?'Baixa amb el muntacàrregues':'Puja amb el muntacàrregues'):
    i?'Llegeix la placa i allibera el fre':'Examina el muntacàrregues barrat');
}
export function useHoist(g:Expedition){
  const i=nearHoist(g);
  if(i<0||!g.hoist)return false;
  const state=g.hoistState;
  state.seen|=1<<i;
  if(!state.open){
    if(!i){g.say('El fre és a dalt. El pou amb travessers encara es pot pujar.',4);return true}
    state.open=true;rememberGuildHoist(g.journey);
    g.say('Placa d’Iora · Els gremis alçaven el mineral per aquest pou. Fre alliberat.',6);
    g.arena.cues.push('lift');return true;
  }
  const dest=g.hoist[1-i],{p,tiles}=g.arena;
  if(!tiles.fits(p,dest[0]-p.w/2,dest[1]-p.h))return false;
  g.setPosition(dest);
  discoverHoist(g);
  g.say(i?'Drecera · Has tornat al túnel':'Drecera · Pont de la ferreria',2);
  g.arena.cues.push('lift');return true;
}
