import {smooth,unit} from './guardian-performance';
import type {BossMesh,XY} from './boss-rig';

const CELL=128,STEP=16,COLUMNS=9;
const points=Array.from({length:COLUMNS*COLUMNS},(_,i):XY=>[i%COLUMNS*STEP,Math.floor(i/COLUMNS)*STEP]);
const faces:Array<readonly [number,number,number]>=[];
for(let y=0;y<COLUMNS-1;y++)for(let x=0;x<COLUMNS-1;x++){
  const i=y*COLUMNS+x;
  faces.push([i,i+1,i+COLUMNS],[i+1,i+COLUMNS+1,i+COLUMNS]);
}
const grid={points,faces,columns:COLUMNS};

type PounceInput={time:number;tele:number;tell:number;vy:number;ground:boolean;contactAt:number;dead:boolean;active:boolean};
export type SpiderPounce=Readonly<{coil:number;reach:number;brace:number;darkness:number;ground:boolean;landing:boolean}>;

export function spiderPounce(s:PounceInput,reduced=false):SpiderPounce|undefined{
  if(reduced||s.dead||!s.active)return;
  if(s.tele>0){
    const q=smooth(1-s.tele/Math.max(.01,s.tell,s.tele));
    return {coil:q,reach:0,brace:0,darkness:smooth(q*1.35),ground:s.ground,landing:false};
  }
  if(!s.ground){
    if(Number.isFinite(s.contactAt))return;
    return {coil:.62*smooth((-s.vy-70)/470),reach:smooth((s.vy+80)/530),brace:0,darkness:0,ground:false,landing:false};
  }
  const age=s.time-s.contactAt;
  if(age<0||age>=.47)return;
  // Forefeet settle first; abdomen and folded legs spring back more slowly.
  const brace=smooth(age/.065)*(1-smooth((age-.065)/.39));
  return {coil:0,reach:1-smooth(age/.17),brace,darkness:0,ground:true,landing:true};
}

export function spiderMesh(p:SpiderPounce):BossMesh{
  const {coil,reach,brace,ground}=p;
  const posed=grid.points.map(([x,y]):XY=>{
    const front=smooth((x-51)/66),rear=1-smooth((x-20)/64);
    const tip=smooth((y-53)/57),body=smooth((y-21)/26)*(1-smooth((y-66)/32));
    const spread=(x-CELL/2)/(CELL/2);
    // A soft leg mask reaches into the tips of the original painted limbs;
    // a separate shell mask is zero at the planted edge.
    const u=x+front*tip*(reach*12+brace*4-coil*6)
      -rear*tip*(reach*3-coil*3)+spread*body*brace*3;
    const v=y+body*(brace*10+coil*7)-tip*(rear*(reach*3)+(ground?0:coil*5))
      +front*tip*reach*(ground?2:6);
    return [u,v];
  });
  return {grid,posed,strength:1};
}
