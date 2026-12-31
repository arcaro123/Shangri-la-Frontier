import type Phaser from 'phaser';
import type {Chart} from './chart';
import type {Expedition} from '../world/expedition';
import {prefs} from './preferences';

export class MiniMap{
  private readonly image:Phaser.GameObjects.Image;
  private readonly canvas:Phaser.Textures.CanvasTexture;
  private last='';
  constructor(scene:Phaser.Scene){
    this.canvas=scene.textures.createCanvas('mini',147,66)!;
    this.image=scene.add.image(0,0,'mini').setOrigin(1,0).setScale(.75).setDepth(10);
  }
  draw(chart:Chart,g:Expedition,left:number,top:number){
    const show=prefs.minimap&&!g.active;
    this.image.setVisible(show);if(!show)return;
    const p=g.arena.p,x=Math.floor(p.cx/32),y=Math.floor(p.cy/32),key=[x,y,chart.version,chart.exitDiscovered,g.cleared.size,g.hasExitKey,g.unlocked,g.hoistState.seen,g.hoistState.open].join('/');
    this.image.setPosition(left+631,top+10);
    if(this.last===key)return;
    this.last=key;
    const c=this.canvas.getContext();
    c.clearRect(0,0,147,66);c.fillStyle='#0a111edb';c.fillRect(0,0,147,66);
    c.strokeStyle='#8c7657';c.strokeRect(.5,.5,146,65);
    c.fillStyle='#586984';
    for(let i=-23;i<=23;i++)for(let k=-10;k<=10;k++){
      if(chart.seen(x+i,y+k)&&g.r.grid[y+k]?.[x+i]!=='#')c.fillRect(72+i*3,32+k*3,3,3);
    }
    for(const o of chart.markers(p.cx,p.cy,g.cleared,g.hasExitKey)){
      const dx=Math.floor(o.x)-x,dy=Math.floor(o.y)-y;
      if(Math.abs(dx)>23||Math.abs(dy)>10||o.kind==='player')continue;
      c.fillStyle=({bench:'#ffa25e',pillars:'#d5dbf5',pillarsUsed:'#a5a9b5',chest:'#f7cd6f',opened:'#b1a38f',entry:'#a2cbb1',locked:'#ffc574',exit:'#71e2c1',hoistClosed:'#d6ae88',hoistOpen:'#b4c6ff'})[o.kind];
      const mx=72+dx*3,my=32+dy*3,gate=o.kind==='locked'||o.kind==='exit';
      if(gate){c.fillRect(mx-1,my-2,5,6);c.fillStyle='#19242c';c.fillRect(mx,my,3,4)}
      else if(o.kind==='hoistOpen'||o.kind==='hoistClosed'){
        // A station must stay visible when the player is standing beside it.
        const hx=Math.abs(dx)<=1&&Math.abs(dy)<=1?mx+(dx<0?-5:5):mx;
        if(hx!==mx)c.fillRect(Math.min(mx,hx),my+1,Math.abs(hx-mx),1);
        c.fillRect(hx-1,my,5,3);c.fillRect(hx,my-1,3,5);
        if(o.kind==='hoistClosed'){c.fillStyle='#19242c';c.fillRect(hx+1,my+1,1,1)}
      }else c.fillRect(mx,my,3,3);
    }
    c.fillStyle='#fff4a8';c.fillRect(71,31,5,5);this.canvas.refresh();
  }
}
