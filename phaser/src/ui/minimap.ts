import type Phaser from 'phaser';
import type {Chart} from './chart';
import type {Expedition} from '../world/expedition';
import {miniCenter,miniPin,miniSize} from './minimap-layout';
import type {Point} from '../world/region';
import {prefs} from './preferences';

export class MiniMap{
  private readonly image:Phaser.GameObjects.Image;
  private readonly canvas:Phaser.Textures.CanvasTexture;
  private last='';
  constructor(scene:Phaser.Scene){
    this.canvas=scene.textures.createCanvas('mini',...miniSize)!;
    this.image=scene.add.image(0,0,'mini').setOrigin(1,0).setScale(.75).setDepth(10);
  }
  hide(){this.image.setVisible(false)}
  draw(chart:Chart,g:Expedition,left:number,top:number,viewScale=1){
    const show=prefs.minimap&&!g.active;
    this.image.setVisible(show);if(!show)return;
    const p=g.arena.p,x=Math.floor(p.cx/32),y=Math.floor(p.cy/32),key=[x,y,chart.version,chart.exitDiscovered,g.cleared.size,g.hasExitKey,g.unlocked,g.hoistState.seen,g.hoistState.open].join('/');
    this.image.setPosition(left+631*viewScale,top+10*viewScale).setScale(.75*viewScale);
    if(this.last===key)return;
    this.last=key;
    const c=this.canvas.getContext();
    const [w,h]=miniSize;
    c.clearRect(0,0,w,h);c.fillStyle='#0a111edb';c.fillRect(0,0,w,h);
    c.save();c.beginPath();c.rect(1,1,w-2,h-2);c.clip();
    c.fillStyle='#586984';
    for(let i=-23;i<=23;i++)for(let k=-10;k<=10;k++){
      if(chart.seen(x+i,y+k)&&g.r.grid[y+k]?.[x+i]!=='#')c.fillRect(72+i*3,32+k*3,3,3);
    }
    const occupied:Point[]=[miniCenter];
    const priority=(kind:string)=>kind==='locked'||kind==='exit'?0:kind==='hoistOpen'||kind==='hoistClosed'?1:kind==='entry'?2:3;
    for(const o of chart.markers(p.cx,p.cy,g.cleared,g.hasExitKey).sort((a,b)=>priority(a.kind)-priority(b.kind))){
      const dx=Math.floor(o.x)-x,dy=Math.floor(o.y)-y;
      if(Math.abs(dx)>23||Math.abs(dy)>10||o.kind==='player')continue;
      c.fillStyle=({bench:'#ffa25e',pillars:'#d5dbf5',pillarsUsed:'#a5a9b5',chest:'#f7cd6f',opened:'#b1a38f',entry:'#a2cbb1',locked:'#ffc574',exit:'#71e2c1',hoistClosed:'#d6ae88',hoistOpen:'#b4c6ff'})[o.kind];
      const anchor:Point=[72+dx*3,32+dy*3],gate=o.kind==='locked'||o.kind==='exit',
        hoist=o.kind==='hoistOpen'||o.kind==='hoistClosed';
      const placed=miniPin(anchor,occupied,gate||hoist);
      if(!placed)continue;
      const [mx,my]=placed;occupied.push(placed);
      if(mx!==anchor[0]||my!==anchor[1]){
        c.strokeStyle=c.fillStyle;c.lineWidth=1;c.beginPath();c.moveTo(anchor[0]+.5,anchor[1]+.5);c.lineTo(mx+.5,my+.5);c.stroke();
      }
      if(gate){c.fillRect(mx-1,my-2,5,6);c.fillStyle='#19242c';c.fillRect(mx,my,3,4)}
      else if(hoist){
        c.fillRect(mx-1,my,5,3);c.fillRect(mx,my-1,3,5);
        if(o.kind==='hoistClosed'){c.fillStyle='#19242c';c.fillRect(mx+1,my+1,1,1)}
      }else c.fillRect(mx,my,3,3);
    }
    c.fillStyle='#fff4a8';c.fillRect(71,31,5,5);c.restore();
    c.strokeStyle='#8c7657';c.lineWidth=1;c.strokeRect(.5,.5,w-1,h-1);this.canvas.refresh();
  }
}
