import type {Box} from '../core/types';
export interface Body extends Box{
  biomeSpeed?:number;
  vx:number;vy:number;ground:boolean;prevX:number;prevY:number;
  stepUp?:boolean;cornerNudge?:number;flying?:boolean;hitWall?:number;hitCeiling?:boolean;safePosition?:[number,number];
}
export type MovingSurface={left:number;right:number;y:number};
const EPS=.01;
export class Tiles{
  private readonly surfaces=new WeakMap<Body,readonly MovingSurface[]>();
  private readonly encounterSurfaces=new WeakMap<Body,readonly MovingSurface[]>();
  setEncounterSurfaces(body:Body,surfaces:readonly MovingSurface[]){
    if(surfaces.length)this.encounterSurfaces.set(body,surfaces);
    else this.encounterSurfaces.delete(body);
  }
  setMovingSurfaces(body:Body,surfaces:readonly MovingSurface[]){
    if(surfaces.length)this.surfaces.set(body,surfaces);
    else this.surfaces.delete(body);
  }
  fits(b:Body,x:number,y:number){
    const t=this.size;
    for(let row=Math.floor(y/t);row<=Math.floor((y+b.h-EPS)/t);row++)
      for(let col=Math.floor(x/t);col<=Math.floor((x+b.w-EPS)/t);col++)
        if(this.tile(col,row)==='#')return false;
    return true;
  }
  constructor(readonly grid:string[],readonly size:number){}
  private passageWall?:Box;
  setPassageWall(box?:Box){this.passageWall=box;}
  tile(x:number,y:number){
    const wall=this.passageWall;
    if(wall&&x>=wall.x&&x<wall.x+wall.w&&y>=wall.y&&y<wall.y+wall.h)return '#';
    return this.grid[y]?.[x]??'#';
  }
  solid(x:number,y:number){return this.tile(Math.floor(x/this.size),Math.floor(y/this.size))==='#'}
  clear(ax:number,ay:number,bx:number,by:number){const n=Math.floor(Math.max(Math.abs(bx-ax),Math.abs(by-ay))/16)+1;for(let i=1;i<n;i++)if(this.solid(ax+(bx-ax)*i/n,ay+(by-ay)*i/n))return false;return true}
  safeStep(b:Body,dir:number){
    const t=this.size,x=b.x+b.w/2+dir*(b.w/2+8),y=b.y+b.h+4,tx=Math.floor(x/t),ty=Math.floor(y/t);
    return ['#','='].includes(this.tile(tx,ty))&&this.tile(tx,ty-1)!=='S'&&!this.solid(x,b.y+b.h/2);
  }
  move(b:Body,dt:number,drop=false){
    // Native Body.move: closest collision face, one-way platforms, one-tile
    // step-up, embedded-position recovery, and a final support probe.
    // Differential fixtures are generated from the fully patched Python.
    const t=this.size,transit=this.surfaces.get(b),arena=!drop&&!b.flying?this.encounterSurfaces.get(b):undefined;
    const platforms=transit?(arena?[...transit,...arena]:transit):arena??[];
    const above=(p:MovingSurface)=>b.x+b.w>p.left+EPS&&b.x<p.right-EPS;
    const cells=(x:number,y:number)=>{const a:[number,number][]=[];for(let ty=Math.floor(y/t);ty<=Math.floor((y+b.h-EPS)/t);ty++)for(let tx=Math.floor(x/t);tx<=Math.floor((x+b.w-EPS)/t);tx++)a.push([tx,ty]);return a};
    const solids=(x:number,y:number)=>cells(x,y).filter(([tx,ty])=>this.tile(tx,ty)==='#');
    const clear=(x:number,y:number)=>solids(x,y).length===0;
    b.prevX=b.x;b.prevY=b.y;
    if(!clear(b.x,b.y)){
      const old=b.safePosition;
      if(old&&Math.abs(old[0]-b.x)+Math.abs(old[1]-b.y)<t*3&&clear(...old)){[b.x,b.y]=old}
      else{
        let found=false;
        for(let distance=1;distance<=t*2&&!found;distance++){
          for(const [x,y] of [[b.x,b.y-distance],[b.x-distance,b.y],[b.x+distance,b.y],[b.x,b.y+distance]])if(clear(x,y)){b.x=x;b.y=y;found=true;break}
        }
      }
      b.vx=b.vy=0;
    }
    b.hitWall=0;b.hitCeiling=false;let grounded=b.ground;b.ground=false;
    const steps=Math.max(1,Math.ceil(Math.max(Math.abs(b.vx*dt),Math.abs(b.vy*dt))/(t/4))),step=dt/steps;
    for(let i=0;i<steps;i++){
      const dx=b.vx*step*(b.biomeSpeed??1);
      if(dx&&!b.hitWall){
        const nx=b.x+dx;let hit=solids(nx,b.y);
        if(hit.length&&grounded&&b.stepUp){
          const ny=Math.min(...hit.map(([,ty])=>ty))*t-b.h;
          if(b.y-ny>0&&b.y-ny<=t+.5&&clear(nx,ny)){b.y=ny;hit=[]}
        }
        if(hit.length){b.x=dx>0?Math.min(...hit.map(([tx])=>tx*t-b.w)):Math.max(...hit.map(([tx])=>(tx+1)*t));b.hitWall=dx>0?1:-1}
        else b.x=nx;
      }
      const dy=b.vy*step;
      if(dy){
        const ny=b.y+dy,hit=solids(b.x,ny);
        if(dy>0){
          const tops=hit.map(([,ty])=>ty*t);
          if(!drop&&!b.flying)for(const [tx,ty] of cells(b.x,ny))if(this.tile(tx,ty)==='='&&b.y+b.h<=ty*t+2&&ny+b.h>=ty*t)tops.push(ty*t);
          for(const surface of platforms)if(above(surface)&&b.y+b.h<=surface.y+EPS&&ny+b.h>=surface.y-EPS)
            tops.push(surface.y);
          if(tops.length){b.y=Math.min(...tops)-b.h;b.vy=0;b.ground=grounded=true}
          else{b.y=ny;grounded=b.ground=false}
        }else if(hit.length){
          // Tiny horizontal forgiveness for the player's head brushing a lip.
          // Both the sideways and upward positions must fit. Enemies and
          // rigid bodies keep the native ceiling collision.
          let corrected=false;
          const preferred=Math.sign(b.vx);
          for(let offset=1;offset<=Math.min(b.cornerNudge??0,t/4)&&!corrected;offset++){
            for(const sign of preferred?[preferred,-preferred]:[1,-1]){
              const nx=b.x+sign*offset;
              if(!clear(nx,b.y)||!clear(nx,ny))continue;
              b.x=nx;b.y=ny;b.ground=grounded=false;corrected=true;break;
            }
          }
          if(!corrected){b.y=Math.max(...hit.map(([,ty])=>(ty+1)*t));b.vy=0;b.hitCeiling=true}
        }
        else{b.y=ny;grounded=b.ground=false}
      }
    }
    if(b.vy>=0&&!b.hitCeiling){
      const below=b.y+b.h,ty=Math.floor((below+EPS)/t);
      if(Math.abs(below-ty*t)<.05){
        b.ground=false;
        for(let tx=Math.floor(b.x/t);tx<=Math.floor((b.x+b.w-EPS)/t);tx++){const c=this.tile(tx,ty);if(c==='#'||(!drop&&!b.flying&&c==='=')){b.ground=true;break}}
      }
    }
    if(b.vy>=0&&platforms.some(p=>above(p)&&Math.abs(b.y+b.h-p.y)<.05))b.ground=true;
    if(clear(b.x,b.y))b.safePosition=[b.x,b.y];
    else if(b.safePosition&&clear(...b.safePosition)){[b.x,b.y]=b.safePosition;b.vx=b.vy=0}
  }
}
