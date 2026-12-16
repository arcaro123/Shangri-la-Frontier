import {Box} from '../core/types';
export interface Body extends Box{vx:number;vy:number;ground:boolean;prevX:number;prevY:number}
export class Tiles{
  constructor(readonly grid:string[],readonly size:number){}
  tile(x:number,y:number){return this.grid[y]?.[x]??'#'}
  solid(x:number,y:number){return this.tile(Math.floor(x/this.size),Math.floor(y/this.size))==='#'}
  clear(ax:number,ay:number,bx:number,by:number){const n=Math.floor(Math.max(Math.abs(bx-ax),Math.abs(by-ay))/16)+1;for(let i=1;i<n;i++)if(this.solid(ax+(bx-ax)*i/n,ay+(by-ay)*i/n))return false;return true}
  move(b:Body,dt:number,drop=false){
    const t=this.size,oldBottom=b.y+b.h; b.prevX=b.x;b.prevY=b.y;b.ground=false;
    const steps=Math.max(1,Math.ceil(Math.max(Math.abs(b.vx*dt),Math.abs(b.vy*dt))/(t/3)));
    for(let i=0;i<steps;i++){
      const dx=b.vx*dt/steps;b.x+=dx;
      const top=Math.floor((b.y+.01)/t),bottom=Math.floor((b.y+b.h-.01)/t);
      if(dx!==0){const tx=Math.floor((dx>0?b.x+b.w-.01:b.x+.01)/t);
        for(let y=top;y<=bottom;y++)if(this.tile(tx,y)==='#'){b.x=dx>0?tx*t-b.w:(tx+1)*t;b.vx=0;break}}
      const dy=b.vy*dt/steps,previous=b.y+b.h;b.y+=dy;
      const left=Math.floor((b.x+.01)/t),right=Math.floor((b.x+b.w-.01)/t);
      if(dy>=0){const ty=Math.floor((b.y+b.h+.01)/t);for(let x=left;x<=right;x++){const c=this.tile(x,ty);
        if(c==='#'||(c==='='&&!drop&&previous<=ty*t+.05&&oldBottom<=ty*t+.05)){b.y=ty*t-b.h;b.vy=0;b.ground=true;break}}}
      else {const ty=Math.floor((b.y+.01)/t);for(let x=left;x<=right;x++)if(this.tile(x,ty)==='#'){b.y=(ty+1)*t;b.vy=0;break}}
    }
  }
}
