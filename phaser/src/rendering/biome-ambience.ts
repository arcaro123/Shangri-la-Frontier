import type Phaser from 'phaser';
import {stoneMix} from './world-material';
import {TILE,type Region} from '../world/region';
import {prefs} from '../ui/preferences';
import type {WallBay} from './terrain-backdrop';
import {BiomeDepth} from './biome-depth';
import {inSecret} from '../world/secret-room';

type Mood='drip'|'dust'|'swamp'|'ice'|'crystal'|'glass'|'vault';
export type WallLight={x:number;y:number};
type Space={x:number;top:number;floor:number;left:number;right:number;seed:number;sources?:readonly WallLight[]};
type Kind={mood:Mood;color:number;glint:number};
const moods:Record<string,Kind>={
  coves:{mood:'drip',color:0x415b68,glint:0x8ac4c9},
  mines:{mood:'dust',color:0xb8895b,glint:0xf0cd91},
  panta:{mood:'swamp',color:0x52665c,glint:0xbbbf72},
  gel:{mood:'ice',color:0x619cbd,glint:0xaad7e7},
  cristall:{mood:'crystal',color:0x776b9d,glint:0xd9a6e5},
  tron:{mood:'glass',color:0xd78d78,glint:0xe8b087},
  fortalesa:{mood:'glass',color:0xbf8a58,glint:0xdcb87f},
  cripta:{mood:'vault',color:0x5c5770,glint:0x9ca5c5}
};
const snap=Math.round;
const wave=(a:number)=>.5+.5*Math.sin(a);
const frac=(a:number)=>a-Math.floor(a);
const CAP=12;
export const mineAmbientBlend=(from:number,to:number,dt:number,quiet:boolean)=>
  quiet?0:from+(to-from)*(1-Math.exp(-Math.max(0,Math.min(.08,dt))*5));

export function ambienceSpaces(r:Pick<Region,'secrets'|'theme'|'exterior'>,bays:WallBay[],lights?:ReadonlyMap<WallBay,readonly WallLight[]>):Space[]{
  return bays.filter(b=>(b.base-b.top)>=3&&(b.right-b.left)>=3)
    .map(b=>({left:b.left*TILE+6,right:b.right*TILE-6,
      x:(b.left+b.right)*TILE/2,
      top:b.top*TILE+4,floor:b.base*TILE-2,seed:b.seed%1009,sources:lights?(lights.get(b)??[]):undefined}))
    .filter(b=>!(r.exterior&&b.left<r.exterior[1]*TILE&&b.right>r.exterior[0]*TILE)
      &&!r.secrets.some(s=>[b.left+1,b.x,b.right-1].some(x=>inSecret(s,x/TILE,(b.floor-16)/TILE))));
}

/** Art layer only. No inputs, bodies, doors, light hazards or persistent state. */
export class BiomeAmbience{
  readonly g:Phaser.GameObjects.Graphics;
  private readonly spots:Space[];
  private readonly style:Kind;
  private readonly depth:BiomeDepth;
  private readonly visible:Space[]=[];
  private mineTime?:number;
  private readonly mineRooms=new Map<Space,number>();
  constructor(scene:Phaser.Scene,private readonly r:Pick<Region,'secrets'|'theme'|'exterior'>,bays:WallBay[],lights?:ReadonlyMap<WallBay,readonly WallLight[]>){
    this.g=scene.add.graphics().setDepth(-8.66);
    this.spots=ambienceSpaces(r,bays,lights);
    this.style=moods[r.theme]??moods.coves;
    this.depth=new BiomeDepth(scene,r.theme);
  }
  draw(left:number,top:number,time:number,px=NaN,py=NaN){
    const calm=prefs.reduceMotion,t=calm?0:time,right=left+640,bottom=top+360;
    this.g.clear();
    const dt=this.mineTime===undefined?1/60:time-this.mineTime;
    this.mineTime=time;
    this.visible.length=0;
    for(const s of this.spots){
      if(s.right<left||s.left>right||s.top>bottom||s.floor<top)continue;
      let focus=0;
      if(this.style.mood==='dust'){
        const aimed=px>=s.left&&px<=s.right&&py>=s.top&&py<=s.floor+.5;
        focus=mineAmbientBlend(this.mineRooms.get(s)??0,aimed?1:0,dt,calm);
        this.mineRooms.set(s,focus);
      }
      this.spot(s,t,calm,focus);
      this.visible.push(s);
      if(this.visible.length===CAP)break;
    }
    this.depth.draw(this.visible,time,calm);
    const ext=this.r.exterior;
    if(ext)this.openAir(Math.max(left,ext[0]*TILE),Math.min(right,ext[1]*TILE),top,t);
  }

  private mist(s:Space,t:number,color:number,intensity:number,h:number){
    const {g}=this;
    const {x,left,right,floor}=s,w=right-left;
    // Overlapping soft-edged ribbons are inside the actual lower pocket.
    for(let i=0;i<3;i++){
      const drift=(wave(t*.40+i*1.6+s.seed)-.5)*w*.22;
      const mid=x+drift,rise=(h-i*4)*(0.72+wave(t*.54+s.seed+i)*.28);
      g.fillStyle(color,intensity*[.30,.42,.55][i]).fillPoints([
        {x:left,y:floor-1},{x:left+w*.10,y:floor-rise*.46},{x:mid-w*.18,y:floor-rise*.72},
        {x:mid,y:floor-rise},{x:mid+w*.18,y:floor-rise*.54},
        {x:right-w*.09,y:floor-rise*.42},{x:right,y:floor-1},
      ],true);
    }
  }

  private shaft(s:Space,from:number,offset:number,width:number,color:number,power:number){
    const {g}=this,{left,right,floor}=s;
    const x=snap(s.x+offset),foot=snap(Math.max(left+18,Math.min(right-18,x+width*.93)));
    for(let i=0;i<3;i++){
      const k=1-i*.20,w=width*k;
      g.fillStyle(color,power*(i===0?1:.55)).fillPoints([
        {x:x-5*k,y:from},{x:x+6*k,y:from},{x:Math.min(right,foot+w),y:floor-4},
        {x:Math.max(left,foot-w),y:floor-4},
      ],true);
    }
    g.fillStyle(color,power*.85).fillEllipse(foot,floor-3,width*1.8,5);
    return foot;
  }

  private spot(s:Space,t:number,calm:boolean,focus=0){
    const {g}=this,{mood,color,glint}=this.style,{x,left,right,top,floor,seed}=s;
    const w=right-left,h=floor-top,dir=seed%2?1:-1;
    const midY=Math.max(top+9,floor-135);
    if(mood==='glass'&&s.sources){
      for(const [j,l] of s.sources.entries()){
        if(l.x<=left+5||l.x>=right-5||l.y>=floor-8)continue;
        const foot=this.shaft(s,l.y,l.x-x,j?19:28,color,j?.032:.063);
        if(!calm)for(let i=0;i<5;i++){
          const a=frac(t*.16+i*.18+seed*.15+j*.3);
          const u=l.x+(foot-l.x)*a+(i%3-1)*a*12;
          if(u>left&&u<right)g.fillStyle(glint,Math.sin(a*Math.PI)*.33).fillRect(snap(u),snap(l.y+(floor-l.y-8)*a),1,1);
        }
      }
      return;
    }
    if(mood==='dust'||mood==='glass'){
      // Exact horizontal origin of the bay light or first real window.
      const offset=mood==='dust'?0:w>=142&&h>=91?-27:0;
      const y=mood==='dust'?Math.max(top+20,floor-108):midY+25;
      const foot=this.shaft(s,y,offset,mood==='dust'?29+6*focus:34,
        mood==='dust'?stoneMix(color,0xf4b774,focus*.56):color,mood==='dust'?.095+.04*focus:.074);
      if(mood==='glass'&&w>=142&&h>=91){
        this.shaft(s,y,27,19,0xc0a49b,.033);
        g.fillStyle(glint,.117).fillRect(foot-13,floor-6,9,2).fillRect(foot+5,floor-6,8,2);
      }
      if(!calm)for(let i=0;i<8;i++){
        const a=frac(t*.16+i*.137+seed*.15),sample=x+offset+(foot-x-offset)*a+(i%3-1)*a*18;
        if(sample<=left||sample>=right)continue;
        g.fillStyle(glint,Math.sin(a*Math.PI)*(.25+i%2*.18))
          .fillRect(snap(sample+Math.sin(a*7+i)*3),snap(y+(floor-y-9)*a),i%3===0?2:1,1);
      }
      return;
    }
    if(mood==='ice'||mood==='crystal'){
      for(let i=0;i<4;i++){
        const a=wave(t*.62+i*1.78+seed),u=x+(i-1.6)*w*.23,v=floor-22-(i%3)*16;
        g.lineStyle(2,glint,.19+a*.08).strokePoints([
          {x:u-12,y:v+8},{x:u-8,y:v+5},{x:u-4,y:v+5},{x:u+8,y:v-7},{x:u+13,y:v-10}],false);
        if(mood==='crystal')g.fillStyle(color,.17).fillTriangle(u-10,floor-5,u+6,v-13,u+12,floor-14);
        if(!calm&&a>.86)g.fillStyle(glint,(a-.86)*2.8).fillRect(snap(u+8),snap(v-8),2,2);
      }
      if(mood==='ice')this.mist(s,t,color,.088,17);
      return;
    }
    this.mist(s,t,color,mood==='swamp'?.095:.16,mood==='swamp'?24:21);
    if(mood==='drip'){
      const u=x+dir*w*.24,phase=frac(t*.49+seed*.29),yy=top+12+(h-18)*phase*phase;
      if(!calm&&phase<.92)g.fillStyle(glint,.47).fillRect(snap(u),snap(yy),2,Math.max(1,snap(phase*6)));
      if(calm||phase>=.90){
        const q=calm?.4:Math.max(0,(phase-.90)*10);
        g.lineStyle(1,glint,(1-q)*.42).strokeEllipse(u,floor-4,9+q*17,2+q*3);
      }
      return;
    }
    if(mood==='swamp'||mood==='vault')for(let i=0;i<(calm?2:6);i++){
      const p=frac(t*.19+seed*.21+i*.173),u=snap(left+12+(w-24)*p),v=snap(floor-13-(i%3)*8-wave(t*.8+i)*11);
      g.fillStyle(glint,(calm?.21:.12+.40*wave(t*1.9+i+seed))*Math.sin(p*Math.PI))
        .fillRect(u,v,i%3===0?2:1,1);
    }
  }

  private openAir(left:number,right:number,top:number,t:number){
    if(right-left<20)return;
    const {g}=this;
    // A very light drifting layer stays beyond openings where no wall exists.
    for(let i=0;i<8;i++){
      const period=147+i*13,phase=i*67+t*(6+i*.8);
      const first=phase+Math.ceil((left-phase)/period)*period;
      for(let x=first;x<right;x+=period){
        const y=top+70+i*26+Math.sin(x*.022+t*.68+i)*8;
        g.fillStyle(i%2?0xa9c8b3:0xdec797,.21+.08*wave(t+i)).fillRect(snap(x),snap(y),i%2?1:3,1);
      }
    }
  }
}
