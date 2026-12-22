import type Phaser from 'phaser';
import type {Region} from '../world/region';

type Palette={rim:number;shadow:number;accent:number};
const palette:Record<string,Palette>={
  coves:{rim:0x91c1c4,shadow:0x101b2d,accent:0x78dfc1},
  mines:{rim:0xcb9e67,shadow:0x23182a,accent:0xe6a953},
  panta:{rim:0x9cae6e,shadow:0x102921,accent:0x9ce1a1},
  gel:{rim:0xa7d9ec,shadow:0x172b4e,accent:0x9edbff},
  cristall:{rim:0xb29de9,shadow:0x1d1b3a,accent:0xf7a6e5},
  tron:{rim:0xd9b577,shadow:0x261726,accent:0xe5cc8d},
  fortalesa:{rim:0xb8a5a6,shadow:0x201c2b,accent:0xdc875f},
  cripta:{rim:0x71b5c3,shadow:0x11223b,accent:0x83dddf},
  exterior:{rim:0xadb585,shadow:0x1b2b30,accent:0xdfd5a5},
};
const pixelHash=(x:number,y:number)=>(Math.imul(x,73856093)^Math.imul(y,19349663))>>>0;
export const terrainPalette=(theme:string):Palette=>palette[theme]??palette.coves;

export function ledgeKind(rows:readonly string[],x:number,y:number){
  const here=rows[y]?.[x],above=rows[y-1]?.[x];
  if(above===undefined||above==='#'||above==='S')return null;
  if(here==='#')return 'stone';
  return here==='='?'oneWay':null;
}

/** Just the first few pixels of a real collision surface. Caches geometry
 * over a tile-wide margin and never marks walls, hazards or empty cells. */
export class TerrainTone{
  private readonly graphics:Phaser.GameObjects.Graphics;
  private tileX=NaN;
  private tileY=NaN;
  constructor(scene:Phaser.Scene,private readonly r:Region){
    this.graphics=scene.add.graphics().setDepth(-6.85);
  }
  draw(left:number,top:number){
    const t=32,tx=Math.floor(left/t),ty=Math.floor(top/t);
    if(tx===this.tileX&&ty===this.tileY)return;
    this.tileX=tx;this.tileY=ty;
    const g=this.graphics.clear(),r=this.r;
    for(let y=Math.max(1,ty-1);y<Math.min(r.h,ty+13);y++){
      for(let x=Math.max(0,tx-1);x<Math.min(r.w,tx+22);x++){
        const surface=ledgeKind(r.grid,x,y);
        if(!surface)continue;
        const c=terrainPalette(r.exterior&&x>=r.exterior[0]&&x<r.exterior[1]?'exterior':r.theme);
        const px=x*t,py=y*t,hash=pixelHash(x,y);
        if(surface==='stone'){
          g.fillStyle(c.shadow,.48).fillRect(px,py+2,t,3)
            .fillStyle(c.rim,.46).fillRect(px,py,t,1)
            .fillStyle(c.rim,.65).fillRect(px+2+hash%20,py+1,4+hash%5,1);
          // Tiny mineral seams: they tint the face, never extend into air.
          if(hash%3===0)g.fillStyle(c.accent,.44).fillRect(px+9,py+7,2,2).fillRect(px+12,py+9,3,1);
        }else{
          g.fillStyle(0x160f26,.65).fillRect(px,py+2,t,2);
          // Broken rhythm distinguishes drop-through ledges from solid rock.
          g.fillStyle(c.accent,.70).fillRect(px+2,py,10,1).fillRect(px+17,py,10,1);
        }
      }
    }
  }
}
