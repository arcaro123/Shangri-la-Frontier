import type {ScenerySpacing} from './scenery-spacing';
import type Phaser from 'phaser';
import {TILE,type Region} from '../world/region';
import {inSecret} from '../world/secret-room';
import {ink,stoneMix} from './world-material';
import {prefs} from '../ui/preferences';
import type {WallBay} from './terrain-backdrop';

type MapData=Pick<Region,'grid'|'theme'|'exterior'|'objects'|'secrets'>;
type Graphic=Phaser.GameObjects.Graphics;
type Motif='wood'|'stone'|'ice'|'crystal'|'root';
const material:Record<string,[Motif,number,number,number]>={
  coves:['stone',0x314155,0x4e6272,0xa0b0a7],
  mines:['wood',0x42322e,0x795b43,0xe8a958],
  panta:['root',0x2a403b,0x476259,0xa4ad5b],
  gel:['ice',0x253e59,0x547b98,0xa1daea],
  cristall:['crystal',0x353853,0x635789,0xb7a3d8],
  tron:['stone',0x4b3746,0x70495a,0xd18d81],
  fortalesa:['stone',0x3e3b48,0x635662,0xc0a592],
  cripta:['stone',0x3e3148,0x625574,0x8db4bc],
  exterior:['stone',0x544d37,0x766745,0xceb076],
};
const mix=(a:number,b:number,q:number)=>stoneMix(a,b,q);
const terrain=(r:MapData,x:number,y:number)=>(r.grid[Math.floor(y/TILE)]?.[Math.floor(x/TILE)]??'#')==='#';
const out=(r:MapData,x:number)=>!!r.exterior&&x>=r.exterior[0]*TILE&&x<r.exterior[1]*TILE;
const snap=Math.round;
export type PortalSetting={x:number;y:number;left:number;right:number;top:number;theme:string};

export function doorSettings(r:MapData):PortalSetting[]{
  return r.objects.filter(o=>o.kind==='portal').map(({x,y})=>{
    const floor=(sign:number)=>{
      let best=42;
      for(let d=48;d<=85;d+=4){
        if(!terrain(r,x+d*sign,y+1)||terrain(r,x+d*sign,y-4))break;
        best=d;
      }
      return best;
    };
    const left=x-floor(-1),right=x+floor(1);
    let top=y-125;
    for(let i=129;i<=193;i+=8){
      if([left+9,x,right-9].some(u=>terrain(r,u,y-i)))break;
      top=y-i;
    }
    return {x,y,left,right,top,theme:out(r,x)?'exterior':r.theme};
  });
}

/** Local proximity only; no physics bodies, input handlers or gameplay state. */
export function sceneryResponse(px:number,py:number,x:number,y:number){
  return Math.max(0,1-Math.hypot((px-x)/116,(py-y)/76));
}

export function paintDoorSetting(g:Graphic,d:PortalSetting){
  const {x,y,left,right,top,theme}=d, [kind,base,edge,light]=material[theme]??material.coves;
  const dark=mix(ink,base,.26),rim=mix(edge,ink,.19),wood=kind==='wood',cave=['coves','gel','cristall','panta'].includes(theme);
  const pts=(points:number[][])=>points.map(([x,y])=>({x,y}));
  // A cutaway in the rear wall, not a second floating rectangle. The
  // foundation follows the real floor, and the lintel stops below rock.
  g.fillStyle(dark,.92).fillPoints(pts([[left-5,y],[left,y-112],[x-33,top+14],[x-16,top],
    [x+17,top],[x+36,top+15],[right,y-112],[right+5,y]]),true);
  g.fillStyle(base,.92).fillPoints(pts([[left,y],[left+4,y-110],[x-31,top+16],[x-14,top+5],
    [x+15,top+5],[x+33,top+18],[right-4,y-110],[right,y]]),true);
  // Continue the wall's running bond (or timber staves) across the
  // gatehouse face, clipped below the sloped shoulders.
  for(let row=0,yy=top+20;yy<y-8;yy+=13,row++){
    const q=Math.min(1,(yy-top-5)/Math.max(1,y-109-top));
    const a=Math.round(x-12+(left+6-x+12)*q),b=Math.round(x+12+(right-6-x-12)*q);
    g.fillStyle(dark,.58).fillRect(a,yy,b-a,1)
      .fillStyle(light,.19).fillRect(a+2,yy+1,Math.max(0,b-a-4),1);
    for(let k=a+((row%2)*18+14);k<b-4;k+=30){
      const size=wood?8:6+(k%4);
      g.fillStyle(dark,.48).fillRect(k,yy-size,1,size);
      if(k%3===0)g.fillStyle(light,.19).fillRect(k+4,yy-5,6,1);
    }
  }
  g.fillStyle(rim,.93).fillPoints(pts([[x-54,y],[x-53,y-94],[x-42,y-119],[x-14,y-140],
    [x+14,y-140],[x+43,y-119],[x+53,y-94],[x+54,y]]),true);
  g.fillStyle(dark,.94).fillPoints(pts([[x-44,y],[x-44,y-94],[x-34,y-113],[x,y-133],
    [x+34,y-113],[x+44,y-94],[x+44,y]]),true);
  for(const s of [-1,1])for(const [dx,dy] of [[51,71],[51,88],[47,108],[34,125],[16,137]]){
    g.fillStyle(dark,.59).fillRect(x+s*dx-3,y-dy,6,2)
      .fillStyle(light,.28).fillRect(x+s*dx-2,y-dy+2,4,1);
  }
  g.fillStyle(mix(edge,light,.33),.75).fillPoints(pts([[x-6,y-141],[x+6,y-141],[x+4,y-133],[x-4,y-133]]),true);
  for(const [a,sign] of [[left+6,1],[right-6,-1]]){
    if(Math.abs(x-a)<52)continue; // wall itself frames doors in very tight corridors
    const width=wood?10:12;
    const footTop=y-9,h=y-top-(cave?38:29),k=y-h;
    g.fillStyle(dark,.96).fillRect(a-width/2-2,k,width+4,h)
      .fillStyle(rim,.93).fillRect(a-width/2,k+4,width,h-4)
      .fillStyle(light,wood?.35:.26).fillRect(a-sign*width*.32,k+6,2,h-15)
      .fillStyle(edge,.88).fillRect(a-width/2-3,footTop,width+6,5)
      .fillStyle(dark,.82).fillRect(a-width/2-5,y-4,width+10,4);
    if(wood){
      g.lineStyle(6,dark).lineBetween(a,k+34,a+sign*24,k+7)
        .lineStyle(2,edge).lineBetween(a,k+32,a+sign*24,k+7);
    }else{
      for(let j=footTop-10;j>k+5;j-=15)g.fillStyle(dark,.67).fillRect(a-width/2,j,width,2)
        .fillStyle(light,.23).fillRect(a-width/2+1,j+2,width-2,1);
    }
  }
  g.fillStyle(dark,.90).fillRect(left,y-5,right-left,5)
    .fillStyle(edge,.72).fillRect(left+5,y-7,right-left-10,2)
    .fillStyle(light,.25).fillRect(x-29,y-8,58,1);
  // Wear joins the surrounding stone/timber and the door frame.
  for(let i=0;i<13;i++){
    const side=i%2?-1:1,px=x+side*(45+(i*19%16)),py=y-14-(i*29%89);
    if(px<left||px>=right)continue;
    g.fillStyle(i%3?dark:light,i%3?.48:.29).fillRect(px,py,2+i%4,1+i%3);
  }
  if(theme==='exterior')for(const s of [-1,1]){
    const a=x+s*50;
    g.fillStyle(rim,.95).fillRect(a-7,y-152,14,12).fillRect(a-2,y-164,8,12)
      .fillStyle(light,.29).fillRect(a-1,y-164,6,2);
  }
}

export class LivingScenery{
  private readonly g:Graphic;
  private readonly sites:WallBay[];
  private readonly doors:PortalSetting[];
  constructor(scene:Phaser.Scene,private readonly r:MapData,bays:WallBay[],doors:PortalSetting[],spacing?:ScenerySpacing){
    this.g=scene.add.graphics().setDepth(-8.3);
    this.doors=doors;
    this.sites=bays.filter(b=>{
      if(b.seed%5>=2||b.base-b.top<3)return false;
      const x=Math.round((b.left+b.right)*TILE/2),y=b.base*TILE,j=b.seed%13;
      const kind=(material[r.theme]??material.coves)[0];
      const built=kind==='wood'||['fortalesa','cripta','tron'].includes(r.theme);
      const root=y-Math.min((b.base-b.top)*32-15,110+j*2);
      return !spacing||spacing.addAccent(built?{left:x-21,right:x+21,top:root,bottom:root+60}:
        {left:x-30,right:x+33,top:y-35,bottom:y},built?1.1:.85);
    });
  }
  draw(left:number,top:number,time:number,px:number,py:number){
    const g=this.g;g.clear();
    const [kind,base,edge,light]=material[this.r.theme]??material.coves;
    const calm=prefs.reduceMotion;
    for(const b of this.sites){
      const x=Math.round((b.left+b.right)*TILE/2),y=b.base*TILE,j=b.seed%13;
      if(x<left-62||x>left+702||y<top-26||y>top+478)continue;
      if(this.r.secrets.some(s=>inSecret(s,x/TILE,(y-1)/TILE)))continue;
      const response=calm?0:sceneryResponse(px,py,x,y-24);
      const built=kind==='wood'||this.r.theme==='fortalesa'||this.r.theme==='cripta'||this.r.theme==='tron';
      if(built){
        const h=Math.min((b.base-b.top)*32-15,110+j*2),root=y-h;
        const pan=calm?0:Math.sin(time*1.8+j)*(1+response*7);
        g.fillStyle(ink,.75).fillRect(x-16,root,32,5).fillStyle(edge,.72).fillRect(x-16,root,32,2);
        if(j%2){
          const xx=x+pan;
          g.lineStyle(2,mix(base,edge,.60),.90).lineBetween(x,root+3,xx,root+43);
          g.fillStyle(ink,.9).fillRect(xx-6,root+41,12,16)
            .fillStyle(light,.42+response*.27).fillRect(xx-3,root+45,6,8);
        }else{
          const xx=x+pan;
          g.fillStyle(mix(base,light,.32),.78).fillPoints([{x:x-10,y:root+4},{x:x+10,y:root+4},
            {x:xx+10,y:root+44},{x:xx+1,y:root+39},{x:xx-10,y:root+46}],true);
          g.fillStyle(light,.42).fillRect(xx-4,root+13,7,5);
        }
      }else{
        const icy=kind==='ice'||kind==='crystal';
        for(let i=0;i<4;i++){
          const u=x+i*10-16,h=10+(j*13+i*5)%21;
          const bend=calm||icy?0:snap(Math.sin(time*2.7+j+i)*(2+response*8));
          g.fillStyle(base,.88).fillTriangle(u-6,y,u+bend+2,y-h,u+7,y)
            .fillStyle(edge,.73).fillTriangle(u,y,u+bend+2,y-h,u+3,y);
        }
        if(response>0)for(let i=0;i<5;i++){
          const age=(time*.73+i*.233)%1,u=snap(x+(i-2)*13+Math.sin(j+age*7+i)*13*age),v=snap(y-18-age*(19+39*response));
          g.fillStyle(light,response*(.22+.60*(1-age))).fillRect(u,v,i%2?2:3,2);
        }
      }
    }
    if(!calm)for(const d of this.doors){
      if(d.x<left-100||d.x>left+740||d.y<top-20||d.y>top+488)continue;
      const response=sceneryResponse(px,py,d.x,d.y-22);
      if(!response)continue;
      const tone=(material[d.theme]??material.coves)[3];
      for(const s of [-1,1])for(let i=0;i<3;i++){
        const a=(time*.81+i*.34)%1;
        g.fillStyle(tone,response*(1-a)*.53).fillRect(Math.round(d.x+s*(47+a*21+Math.sin(time*3+i)*3)),
          Math.round(d.y-18-a*(28+i*8)),2+i%2,2);
      }
    }
  }
}
