import type Phaser from 'phaser';
import {silkLife,type SilkThread} from '../bosses/silk-threads';
import {clamp} from '../core/types';

const SAGE=0xc6e3aa,IVORY=0xf5ffd9,SHADOW=0x20352c;
export function silkThreadEffect(
  g:Phaser.GameObjects.Graphics,line:SilkThread,delay:number,fullDelay:number,life:number,reduced=false,
){
  const [ax,ay]=line.from,[bx,by]=line.to;
  const dx=bx-ax,dy=by-ay,length=Math.hypot(dx,dy)||1;
  const nx=-dy/length,ny=dx/length;
  const warning=delay>0;
  const time=warning?clamp(1-delay/Math.max(.001,fullDelay),0,1):clamp(life/silkLife,0,1);
  const radius=line.radius;
  const between=(t:number)=>[ax+dx*t,ay+dy*t] as const;
  // Where a diagonal runs into the floor, it disappears into the stone
  // instead of laying a bright line over the terrain tiles.
  const ink=(x0:number,y0:number,x1:number,y1:number)=>{
    const limit=line.floor-2;
    if(y0>=limit&&y1>=limit)return;
    const t=(limit-y0)/(y1-y0);
    if(y0>=limit){x0+=(x1-x0)*t;y0=limit}
    else if(y1>=limit){x1=x0+(x1-x0)*t;y1=limit}
    g.lineBetween(x0,y0,x1,y1);
  };
  const strand=(offset:number)=>ink(ax+nx*offset,ay+ny*offset,bx+nx*offset,by+ny*offset);
  g.lineStyle(radius*2+3,SHADOW,warning?.33:.58);
  strand(0);
  if(warning){
    // Full dangerous width is visible; a woven progress line fills inside it.
    g.lineStyle(radius*2,SAGE,.10+.13*time);strand(0);
    g.lineStyle(2,SAGE,.41+.42*time);
    for(let i=0,n=Math.ceil(length/24);i<n;i++){
      const [x0,y0]=between(i/n),[x1,y1]=between((i+.47)/n);
      ink(x0,y0,x1,y1);
    }
    // Brighten the whole strand together: no revealing leading tip.
    g.lineStyle(1,IVORY,.12+.38*time);strand(0);
  }else{
    g.lineStyle(radius*2,SAGE,.18+.25*time);strand(0);
    g.lineStyle(2,IVORY,reduced?.82:.55+.36*time);strand(0);
    const n=Math.ceil(length/30);
    g.lineStyle(1,IVORY,.54);
    for(let i=1;i<n;i++){
      const [x,y]=between(i/n),w=radius*.9;
      ink(x+nx*w,y+ny*w,x-nx*w+dx/length*5,y-ny*w+dy/length*5);
    }
  }
}
