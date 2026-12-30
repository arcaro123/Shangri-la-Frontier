import type Phaser from 'phaser';
import {bossDeckHitboxes,type BossDeck,type BossPlatforms} from '../bosses/platforms';

type G=Phaser.GameObjects.Graphics;
type Palette=[number,number,number,number];
const wood:Palette=[0x302a2d,0x57443c,0x907253,0xbca381];
const material:Record<string,Palette>={
  gel:[0x283844,0x415767,0x709aa9,0xc0e1e5],
  cristall:[0x342f47,0x554a64,0x8c79a0,0xccc1d8],
  tron:[0x302e3a,0x584c55,0x8d7685,0xc6abb2],
  fortalesa:[0x37282a,0x65443f,0x99685c,0xcfa18e],
  panta:[0x303935,0x46584c,0x6f8467,0xa9b696]
};
function platform(g:G,d:BossDeck,theme:string,age:number,marked:boolean,color:number,quiet:boolean){
  const [ink,shade,beam,cap]=material[theme]??wood,{left:l,right:r,y}=d,w=r-l;
  for(const [i,x] of [l+15,r-15].entries()){
    const bottom=d.foundation[i],top=d.brokenAt===undefined?y+7:Math.max(y+10,bottom-19);
    g.fillStyle(ink).fillRect(x-4,top,9,bottom-top);
    g.fillStyle(shade).fillRect(x-3,top,6,bottom-top-2);
    g.fillStyle(beam).fillRect(x-2,top+2,1,Math.max(1,bottom-top-5));
    g.fillStyle(ink).fillRect(x-8,bottom-6,17,6);
    g.fillStyle(shade).fillRect(x-7,bottom-6,15,2);
    if(d.brokenAt===undefined){
      const cross=Math.min(bottom-9,y+33),to=x+(i?-1:1)*27;
      g.lineStyle(6,ink).lineBetween(x,cross,to,y+6);
      g.lineStyle(3,shade).lineBetween(x,cross-1,to,y+6);
    }else{
      g.fillStyle(beam).fillTriangle(x-3,top,x+2,top-5,x+4,top+4);
    }
  }
  if(d.brokenAt!==undefined){
    const t=age-d.brokenAt;
    if(t<.68&&!quiet)for(let i=0;i<9;i++){
      const x=l+8+(w-14)*i/8+(i-4)*14*t;
      const bottom=d.foundation[+(i>4)],v=Math.min(bottom-3,y+(i%3-3)*22*t+135*t*t);
      g.fillStyle(i%2?beam:cap,1-t/.68).fillRect(x,v,4+i%4,2+i%3);
    }
    return;
  }
  g.fillStyle(ink).fillRect(l-1,y,w+2,12).fillRect(l+4,y+12,w-8,3);
  g.fillStyle(shade).fillRect(l,y+2,w,8);
  g.fillStyle(beam).fillRect(l+1,y+1,w-2,3);
  for(let x=l+12,i=0;x<r-9;x+=17,i++){
    g.fillStyle(ink).fillRect(x,y+3,1,7);
    g.fillStyle(beam).fillRect(x+5,y+5,7+i%4,1);
    g.fillStyle(cap).fillRect(x-4,y+1,4,1);
  }
  for(const x of [l+13,r-17]){
    g.fillStyle(ink).fillRect(x,y+2,6,9);
    g.fillStyle(beam).fillRect(x+1,y+3,4,6);
    g.fillStyle(cap).fillRect(x+2,y+5,2,2);
  }
  if(marked){
    g.fillStyle(color,.83).fillRect(l,y,w,2);
    g.fillStyle(color,.19).fillRect(l,y-6,w,7);
    for(const x of [l-3,r+3])
      g.lineStyle(2,color).lineBetween(x,y-20,x,y).lineBetween(x,y,x+(x<l?8:-8),y);
  }
}
function strike(g:G,active:NonNullable<BossPlatforms['strike']>,quiet:boolean){
  const {deck:d,profile,phase,from:[sx,sy]}=active,{left:l,right:r,y}=d,w=r-l,x=(l+r)/2;
  const hit=phase==='impact',a=hit?Math.min(1,active.left/.24):.46;
  const c=profile.color;
  if(!hit)for(const hard of bossDeckHitboxes(active))
    g.fillStyle(c,.10).fillRect(hard.x,hard.y,hard.w,hard.h-6)
      .fillStyle(c,.76).fillRect(hard.x,y-3,hard.w,2);
  const line=(x1:number,y1:number,x2:number,y2:number,width=1,opacity=a)=>g.lineStyle(width,c,opacity).lineBetween(x1,y1,x2,y2);
  const plate=(x:number,y:number,n:number)=>g.fillStyle(c,a).fillTriangle(x,y-n,x-n,y,x+n,y).fillTriangle(x,y+n,x-n,y,x+n,y);
  switch(profile.fx){
    case 'hook':{
      const kx=l+w*.53,ky=y-33;
      line(sx,sy,kx,ky,hit?4:2);
      for(let i=1;i<8;i++){
        const s=i/8;g.lineStyle(1,c,a).strokeEllipse(sx+(kx-sx)*s,sy+(ky-sy)*s,8,5);
      }
      line(kx,ky,kx,y-6,3);line(kx,y-6,kx-9,y-1,3);line(kx-9,y-1,kx-14,y-10,3);break;
    }
    case 'crag':
      for(let i=-1;i<=1;i++){
        const bx=x+i*29;
        g.fillStyle(c,hit?a*.72:.16).fillTriangle(bx-11,y+12,bx+10,y+12,bx+i*6,y-(hit?55:33));
        line(bx-14,y+3,bx+13,y+3,2);
      }
      break;
    case 'silk':
      for(let i=0;i<5;i++){
        const dx=l+i*w/4,dy=y-20-((i%2)*14);
        line(sx,sy,sx+(dx-sx)*.74,dy,hit?3:1);
        line(sx+(dx-sx)*.74,dy,dx,y,hit?3:1);
        line(dx,y-4,dx+(i-2)*4,y+11,1);
      }
      break;
    case 'echo':
      for(let i=0;i<3;i++){
        const span=26+i*32;
        g.lineStyle(hit?3:1,c,a*(.9-i*.18)).strokeEllipse(x,y-17,span,20+i*15);
      }
      if(hit)line(sx,sy,x,y-18,2);
      break;
    case 'slash': {
      const dir=x>=sx?1:-1;
      const x1=dir>0?l-16:r+16,x2=dir>0?r+12:l-12;
      if(hit)g.fillStyle(c,a*.35).fillTriangle(x1,y+16,x2,y-60,x2-dir*55,y-5);
      line(x1,y+12,x2,y-58,hit?4:2);
      line(x1+dir*27,y+13,x2,y-39,hit?2:1);break;
    }
    case 'rune':
      for(const rx of [l+w*.27,r-w*.27]){
        const ry=y-27;
        g.lineStyle(hit?3:1,c,a).strokeCircle(rx,ry,15);
        line(rx,ry-14,rx+9,ry+5,2);line(rx+9,ry+5,rx-9,ry+5,2);line(rx-9,ry+5,rx,ry-14,2);
        if(hit)line(rx,ry+10,rx,y+10,4);
      }
      break;
    case 'fire':{
      const dx=x>=sx?1:-1,start=x-dx*w*.4;
      for(let i=0;i<6;i++){
        const hx=start+i*dx*(w*.8/5),hy=y-10-(i%3)*9;
        if(hit)g.fillStyle(c,a*.57).fillTriangle(hx-9,y+3,hx+9,y+3,hx-dx*13,hy-19);
        else line(hx-4,hy+4,hx+3,hy-7,1);
      }
      if(hit&&!quiet)line(sx,sy,start,y-14,4,a*.85);
      break;
    }
    case 'shield':{
      const dir=x>=sx?1:-1,edge=dir>0?l:r;
      for(let i=0;i<3;i++){
        const mx=edge+dir*(15+i*29),ny=y-19;
        line(mx-dir*10,ny-11,mx+dir*6,ny,hit?4:2);
        line(mx+dir*6,ny,mx-dir*10,ny+11,hit?4:2);
      }
      if(hit)line(sx,sy,edge,y-18,3,a*.7);
      break;
    }
    case 'hammer':
      for(const hx of [x-w*.25,x+w*.25]){
        line(hx,y-63,hx,y-20,hit?3:1);
        g.fillStyle(c,a*.84).fillRect(hx-11,y-(hit?14:33),22,12);
        line(hx-17,y+2,hx+17,y+2,hit?3:1);
      }
      break;
    default:
      for(let i=0;i<3;i++){
        const cx=l+17+i*(w-34)/2,cy=y-54-(i===1?10:0);
        plate(cx,cy,6);line(cx,cy+6,cx,y,hit?5:1);
      }
  }
}
export function drawBossPlatforms(back:G,foreground:G,m:BossPlatforms,theme:string,quiet:boolean){
  for(const d of m.decks)platform(back,d,theme,m.time,m.strike?.deck===d&&m.strike.phase==='tell',m.profile.color,quiet);
  if(m.strike)strike(foreground,m.strike,quiet);
}
