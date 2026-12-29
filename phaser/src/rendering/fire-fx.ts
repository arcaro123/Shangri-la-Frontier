import type Phaser from 'phaser';
import {fireBurstLifetime,type Shot} from '../combat/projectiles';
import {orb,writeOrbFrame} from './ember-orb';

type Graphics=Phaser.GameObjects.Graphics;
type Blast={x:number;y:number;radius:number;life:number};
const snap=(p:number)=>Math.round(p/2)*2;

function disc(g:Graphics,x:number,y:number,r:number,color:number,alpha=1){
  g.fillStyle(color,alpha).fillCircle(x,y,r);
}

const key='vortex-molten-orb-v1';
type OrbPool={sprites:Phaser.GameObjects.Image[];used:number};
const spritePools=new WeakMap<Graphics,OrbPool>();

export function beginFireFrame(g:Graphics){
  const pool=spritePools.get(g);
  if(!pool)return;
  // No allocations per shot once the pool is warmed; already removed
  // projectiles cannot leave a visual behind when a slot is reused.
  for(let i=0;i<pool.used;i++)pool.sprites[i].setVisible(false);
  pool.used=0;
}

function moltenSprite(g:Graphics){
  const scene=g.scene,textures=scene.textures;
  if(!textures.exists(key)){
    const tex=textures.createCanvas(key,orb.width,orb.height*orb.frames);
    if(!tex)return;
    const context=tex.getContext(),image=context.createImageData(orb.width,orb.height);
    for(let i=0;i<orb.frames;i++){
      writeOrbFrame(image.data,i);
      context.putImageData(image,0,i*orb.height);
      tex.add('flame-'+i,0,0,i*orb.height,orb.width,orb.height);
    }
    tex.refresh();
  }
  let pool=spritePools.get(g);
  if(!pool){
    pool={sprites:[],used:0};
    spritePools.set(g,pool);
  }
  const i=pool.used++;
  return pool.sprites[i]??=scene.add.image(0,0,key,'flame-0').setDepth(g.depth+.01);
}

export function drawFireball(g:Graphics,s:Shot,t:number,reduced:boolean){
  const x=snap(s.x),y=snap(s.y),r=s.w*.46,d=s.vx<0?-1:1,phase=reduced?0:t*17;
  const sprite=moltenSprite(g);
  // Same in-flight radius as before. Center the textured round body, not
  // its long tail, on the real projectile; mirror both on a leftward shot.
  disc(g,x,y,r*1.35,0xd6311b,.115);
  disc(g,snap(x+d*r*.17),y,r*.97,0xffaa40,.17);
  if(sprite){
    const frame=reduced?0:Math.floor(t*22)%orb.frames,scale=r/orb.radius;
    sprite.setFrame('flame-'+frame).setOrigin(.5,orb.cy/orb.height)
      .setScale(scale).setFlipX(d<0).setPosition(x+(orb.width/2-orb.cx)*scale*d,y).setVisible(true);
  }else{
    disc(g,x,y,r,0xf1421b);
    disc(g,x+d*r*.1,y,r*.75,0xff9f22);
  }
  if(!reduced)for(let i=0;i<9;i++){
    const age=(t*4+i/9)%1,dx=snap(r*(1.02+age*1.50));
    const dy=snap(Math.sin(i*2.39+phase*.6)*r*(.43+age*.31)-age*3);
    g.fillStyle(i%2?0xffa442:0xf05e29,(1-age)*.72).fillRect(x-d*dx,y+dy,i%3?2:3,i%3?2:3);
  }
}

export function drawFireburst(g:Graphics,b:Blast,reduced:boolean){
  const x=snap(b.x),y=snap(b.y),left=Math.max(0,Math.min(1,b.life/fireBurstLifetime)),p=1-left;
  const r=b.radius*(1-.82*left*left);
  const c=Math.min(46,b.radius*.27)*(1+p*.27);
  // Never wash out the screen: bright pixels stay close to the impact,
  // while a broken, quickly fading rim indicates the real area.
  if(p<.43){
    const glow=Math.min(r,b.radius*.48);
    disc(g,x,y,glow,0x9b391f,left*.17);
    g.lineStyle(2,0xffa646,left*.48).strokeCircle(x,y,glow);
  }
  if(p<.56){
    disc(g,x,y,c*1.16,0x792722,left*.64);
    disc(g,x,y,c,0xff7b2c,left*.84);
    disc(g,x,y,c*.52,0xffd77e,left*.94);
    if(!reduced)disc(g,x,y,c*.26,0xfff1cc,left*.89);
  }
  const opacity=left*(reduced?.40:.70);
  g.lineStyle(2,0xf77232,opacity);
  for(let i=0;i<10;i++){
    const a=i*Math.PI/5,e=a+(reduced?.26:.35);
    g.lineBetween(snap(x+Math.cos(a)*r),snap(y+Math.sin(a)*r),
      snap(x+Math.cos(e)*r),snap(y+Math.sin(e)*r));
  }
  if(reduced)return;
  for(let i=0;i<14;i++){
    const a=i*2.399963,reach=r*(.32+.44*(i%5)/4);
    const sx=snap(x+Math.cos(a)*reach),sy=snap(y+Math.sin(a)*reach-p*p*12);
    g.fillStyle(i%3===0?0xffcf70:0xf06635,left*.92).fillRect(sx,sy,i%3===0?6:4,4);
  }
}

function cross(g:Graphics,x:number,y:number,n:number,color:number,alpha:number){
  g.fillStyle(color,alpha).fillRect(x-n,y-1,2*n,2).fillRect(x-1,y-n,2,2*n);
}

function corona(g:Graphics,x:number,y:number,r:number,ext:number,color:number,alpha:number){
  g.lineStyle(2,color,alpha);
  for(let i=0;i<8;i++){
    const a=i*Math.PI/4,b=a+ext;
    g.lineBetween(snap(x+Math.cos(a)*r),snap(y+Math.sin(a)*r),
      snap(x+Math.cos(b)*r),snap(y+Math.sin(b)*r));
  }
}

export function drawFireCharge(g:Graphics,p:Pick<import('../player/player').Player,'attack'|'cx'|'cy'|'castFlash'>,t:number,reduced:boolean){
  const attack=p.attack,proj=attack?.weapon.proj;
  if(!attack||(proj!=='fire'&&proj!=='black_sun'))return;
  const dark=proj==='black_sun',dir=attack.face;
  const progress=Math.max(0,Math.min(1,attack.t/Math.max(.05,attack.weapon.startup)));
  const x=snap(p.cx+dir*(23+progress*10)),y=snap(p.cy-14);
  const gold=dark?0xcd82f4:0xffa43e,white=dark?0xf9d1ff:0xffefb4;
  if(attack.fired){
    const kick=p.castFlash/.15;
    if(kick<=0)return;
    const edge=x+dir*(9+(1-kick)*19);
    corona(g,edge,y,8+(1-kick)*23,.19,gold,kick*.80);
    g.lineStyle(2,white,kick*.88).lineBetween(x-dir*6,y,edge+dir*6,y);
    if(!reduced)for(let i=0;i<6;i++){
      const n=(1-kick)*(13+i*4);
      cross(g,snap(edge-dir*n),snap(y+(i%2?1:-1)*n*.6),2,i%2?white:gold,kick*.68);
    }
    return;
  }
  const r=(dark?5:3)+progress*(dark?18:12);
  if(dark){
    drawBlackSunCore(g,x,y,r,progress>.8?1:.75);
    corona(g,x,y,r+8,.21,0xc890ed,.20+progress*.55);
  }else{
    const ember=moltenSprite(g);
    const scale=r/orb.radius;
    if(ember)ember.setFrame('flame-'+(reduced?0:Math.floor(t*22)%orb.frames))
      .setOrigin(.5,orb.cy/orb.height).setScale(scale).setFlipX(dir<0)
      .setPosition(x+(orb.width/2-orb.cx)*scale*dir,y).setVisible(true);
    else disc(g,x,y,r,gold);
    disc(g,x+dir*2,y-2,r*.46,0xffd368,.65);
    cross(g,x+dir*2,y-2,Math.max(2,Math.floor(r*.28)),white,.85);
  }
  if(reduced)return;
  // Cinders curl toward the casting hand instead of orbiting as UI dots.
  for(let i=0;i<9;i++){
    const q=(t*(dark?1.7:2.8)+i/9)%1,spread=r+(1-q)*(dark?23:18);
    const a=i*2.39996+q*1.7;
    const px=snap(x+Math.cos(a)*spread-dir*(1-q)*8),py=snap(y+Math.sin(a)*spread*.67+(1-q)*6);
    g.fillStyle(i%3?gold:white,(.2+progress*.6)*q).fillRect(px,py,i%3?2:4,2);
  }
}

function drawBlackSunCore(g:Graphics,x:number,y:number,r:number,alpha:number){
  disc(g,x,y,r*1.40,0x522278,alpha*.29);
  disc(g,x,y,r,0x5d337e,alpha);
  disc(g,x,y,r*.84,0xdd8af4,alpha);
  disc(g,x,y,r*.66,0x25142f,alpha);
  g.lineStyle(2,0xfbd1ff,alpha*.8).lineBetween(x+r*.60,y-r*.52,x+r*.23,y-r*.83);
  corona(g,x,y,r*1.13,.14,0xdaa1fc,alpha*.77);
}

export function drawBlackSun(g:Graphics,s:Shot,t:number,reduced:boolean){
  const x=snap(s.x),y=snap(s.y),r=s.w*.40,d=Math.sign(s.vx)||1;
  for(let i=0;i<4;i++){
    const k=i*7,m=i%2?-1:1;
    g.fillStyle(i%2?0xa462d5:0x673b9b,.52-i*.08)
      .fillTriangle(x,y+m*r*.72,x-d*(r*2.5+k),y+m*(r*.54+k*.36),x-d*r*.51,y+m*r*.31);
  }
  drawBlackSunCore(g,x,y,r,1);
  if(!reduced)for(let i=0;i<8;i++){
    const q=(t*4+i/8)%1,z=(1+i%3)*.25;
    cross(g,snap(x-d*r*(1+q*3)),snap(y+Math.sin(i*2.4)*r*(.5+q*z)),2,i%2?0xc27df0:0xf9d1ff,.68*(1-q));
  }
}

export function drawBlackSunBurst(g:Graphics,b:Blast,reduced:boolean){
  const p=Math.max(0,Math.min(1,1-b.life/fireBurstLifetime)),left=1-p;
  const {x,y}=b,r=b.radius*(.22+.78*Math.sqrt(p));
  drawBlackSunCore(g,snap(x),snap(y),Math.max(15,48*(1-p*.71)),left);
  corona(g,x,y,r,.28,0xd398fa,left*.71);
  corona(g,x,y,r*.72,.15,0x8655be,left*.76);
  if(!reduced)for(let i=0;i<15;i++){
    const a=i*2.39996,reach=r*(.26+(i%4)*.22),sx=snap(x+Math.cos(a)*reach),sy=snap(y+Math.sin(a)*reach);
    g.lineStyle(2,i%4?0xd39bfa:0xffe6fe,left*.83).lineBetween(sx,sy,snap(sx+Math.cos(a)*13),snap(sy+Math.sin(a)*13));
  }
}
