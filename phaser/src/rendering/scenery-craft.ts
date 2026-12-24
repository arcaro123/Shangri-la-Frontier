import {wearMiniature} from './miniature-material';
import type {DecorArt} from './biome-decor-art';

export type Theme='coves'|'mines'|'panta'|'gel'|'cristall'|'tron'|'fortalesa'|'cripta';
type Point=[number,number];
type Pen={
  rec:(c:number,a:number,x:number,y:number,w:number,h:number)=>void;
  pol:(c:number,a:number,p:number[][])=>void;
  stroke:(c:number,a:number,p:number[][],width?:number)=>void;
};
type Profile={rim:Point[];foot:number;variation:number;layers:number};
const profiles:Record<Theme,Profile>={
  coves:{rim:[[-35,-2],[-38,-19],[-31,-36],[-20,-44],[-11,-51],[8,-49],[25,-41],[34,-25],[39,-2]],foot:14,variation:7,layers:3},
  mines:{rim:[[-34,-2],[-33,-39],[-23,-48],[25,-48],[33,-40],[34,-2]],foot:11,variation:3,layers:2},
  panta:{rim:[[-42,-2],[-39,-17],[-31,-31],[-17,-40],[3,-43],[21,-36],[31,-23],[37,-2]],foot:19,variation:10,layers:2},
  gel:{rim:[[-39,-2],[-37,-26],[-25,-42],[-12,-50],[2,-61],[12,-53],[29,-46],[39,-31],[41,-2]],foot:16,variation:8,layers:3},
  cristall:{rim:[[-38,-2],[-42,-20],[-37,-34],[-20,-51],[-7,-55],[7,-49],[24,-55],[37,-38],[40,-19],[37,-2]],foot:16,variation:8,layers:3},
  tron:{rim:[[-35,-2],[-35,-29],[-29,-42],[-18,-50],[-6,-55],[0,-60],[6,-55],[18,-50],[29,-42],[35,-29],[35,-2]],foot:17,variation:4,layers:3},
  fortalesa:{rim:[[-42,-2],[-42,-31],[-35,-43],[-23,-51],[-11,-54],[11,-54],[23,-51],[35,-43],[42,-31],[42,-2]],foot:19,variation:3,layers:3},
  cripta:{rim:[[-39,-2],[-39,-24],[-32,-40],[-20,-49],[0,-51],[20,-48],[32,-40],[39,-25],[39,-2]],foot:17,variation:5,layers:3},
};
export const craft=(theme:string):Profile=>profiles[theme as Theme]??profiles.coves;

export function panelGrain(p:Pen,theme:string,x:number,y:number,w:number,h:number,wear:number){
  const {rec,stroke}=p;
  if(w<6||h<5)return;
  // Marks follow material structure, not the shape of the screen or the camera.
  if(theme==='mines'||theme==='panta'){
    const tall=h>w;
    for(let i=1;i<=2;i++){
      const n=(wear+i*11)%5;
      if(tall)stroke(i===1?2:0,.38,[[x+i*w/3,y+1],[x+i*w/3+1,y+h*.37],[x+i*w/3,y+h-2]],1);
      else stroke(i===1?2:0,.36,[[x+2,y+h/3+n*.3],[x+w*.48,y+h/3+1],[x+w-2,y+h/3+n*.15]],1);
    }
    rec(2,.5,x+2,y+2,1,1);rec(0,.64,x+w-3,y+h-3,2,2);
  }else if(theme==='gel'||theme==='cristall'){
    stroke(2,.46,[[x+1,y+h*.65],[x+w*.44,y+2],[x+w*.78,y+2]],1);
    stroke(0,.45,[[x+w*.53,y+2],[x+w*.38,y+h*.52],[x+w*.66,y+h-2]],1);
    rec(3,.35,x+w*.67,y+2,2,1);
  }else{
    for(let i=2;i<h-1;i+=5){
      const offset=(i*17+wear*13)%Math.max(1,w-5);
      rec(0,.32,x+2,y+i,w-4,1);
      rec(2,.36,x+2+offset,y+i+1,Math.min(4,w-offset-3),1);
    }
    if(theme==='cripta')rec(2,.3,x+1,y+h*.72,w-2,1);
  }
}

export function paintVault(theme:string,p:Pen,wear:number){
  const {rim,foot,layers}=craft(theme),{rec,pol,stroke}=p;
  const outer=rim.map(([x,y])=>[x,y+1]);
  // The strokes leave the centre open; chamfers and joints follow the arch.
  stroke(0,.86,outer,theme==='mines'?11:14);
  stroke(1,.91,rim,theme==='mines'?8:10);
  const lip=rim.map(([x,y])=>[x*.99,y-2]);
  stroke(2,.54,lip,2);
  stroke(0,.51,rim.map(([x,y])=>[x*.91,y+2]),1);
  for(const [i,[x,y]] of rim.entries()){
    if(i===0||i===rim.length-1)continue;
    const d=(i+wear)%3;
    stroke(0,.64,[[x-3,y-3],[x+2,y+d],[x+2,y+4]],1);
    rec(3,.28,x+2,y-2,2,1);
  }
  for(const sign of [-1,1]){
    const x=(sign<0?rim[0][0]:rim[rim.length-1][0]);
    rec(0,.75,x-foot*.5,-4,foot,4);
    rec(2,.34,x-foot*.45,-5,foot*.9,1);
  }
  if(theme==='mines'){
    for(const d of [-1,1]){
      stroke(1,.93,[[d*32,-36],[d*21,-47]],5);
      rec(3,.46,d*29,-41,2,2);rec(0,.8,d*21,-45,2,2);
    }
    rec(2,.42,-19,-49,39,1);
  }else if(theme==='panta'){
    for(const d of [-1,1])for(let i=0;i<3;i++){
      const x=d*(22+i*5),y=-36+(i-1)*3;
      stroke(i%2+1,.63,[[x,y],[x-d*1,y+9],[x+d*4,y+19],[x+d*1,y+24]],i===0?2:1);
      rec(2,.47,x+d*2,y+17,3,2);
    }
  }else if(theme==='gel'||theme==='cristall'){
    for(let i=0;i<layers;i++){
      const x=-19+i*16,y=(theme==='gel'?-46:-48)+(i%2)*2,h=7+((i+wear)%3)*3;
      pol(1,.92,[[x-4,y],[x+4,y-1],[x+2,y+h-1],[x,y+h]]);
      stroke(3,.45,[[x+1,y],[x+1,y+h-2]],1);
    }
  }else if(theme==='tron'){
    pol(1,.92,[[-7,-55],[0,-64],[7,-55],[3,-48],[-3,-48]]);
    stroke(3,.51,[[-5,-55],[0,-61],[4,-55],[0,-51]],1);
    for(const q of [-1,1])rec(2,.45,q*34-3,-31,6,2);
  }else if(theme==='fortalesa'){
    for(const q of [-1,1])for(let i=0;i<3;i++){
      rec(2,.34,q*43-5,-12-i*9,8,2);
      rec(0,.63,q*42-2,-10-i*9,3,2);
    }
    rec(1,.8,-5,-58,10,7);rec(2,.53,-4,-57,8,1);
  }else if(theme==='cripta'){
    rec(2,.47,-25,-33,50,2);
    for(const q of [-1,1])rec(2,.42,q*37-4,-10,8,2);
  }
}

export function sculptPixels(art:DecorArt){
  const n=Math.max(...art.rows.map(r=>r.length)),h=art.rows.length;
  const get=(x:number,y:number)=>Number(art.rows[y]?.[x])||0;
  const result=Array.from({length:h*2},()=>Array<number>(n*2).fill(0));
  let seed=0;for(const c of art.name)seed=(seed*31+c.charCodeAt(0))>>>0;
  for(let y=0;y<h*2;y++)for(let x=0;x<n*2;x++){
    const sx=x>>1,sy=y>>1,dx=x%2?1:-1,dy=y%2?1:-1;
    const v=get(sx,sy),a=get(sx+dx,sy),b=get(sx,sy+dy),d=get(sx+dx,sy+dy);
    if(!v&&a>=2&&b>=2&&d) {result[y][x]=Math.min(a,b);continue;}
    if(!v)continue;
    // Keep tips and edges crisp; chip corners only when the parent pixel survives.
    if(!a&&!b&&d===0&&v<4&&((x+y+(seed%7))%4===0))continue;
    let value=v===1?1:v+1;
    if(v>=2&&dy===-1&&!b)value=Math.min(5,value+1);
    if(v>=2&&dy===1&&!b)value=Math.max(2,value-1);
    if(v>=2&&(x*11+y*7+(seed%23))%19===0)value=Math.max(2,value-1);
    result[y][x]=value;
  }
  return wearMiniature(art,result).map(r=>r.map(v=>v||'.').join(''));
}
