import {assetURL} from '../core/assets';
import type Phaser from 'phaser';
import {fieldLight} from './field-lighting';
import {brass,emberLight,ink,stoneMix} from './world-material';
import {TILE,type Landmark,type Region} from '../world/region';
import {enhancedSecret,inSecret} from '../world/secret-room';
import {CABIN_HALF,cabinSignal,type Cabin,type Transit} from '../world/transit';
import {keyName,prefs} from '../ui/preferences';

const atlas='world-landmarks';
const accents:Record<string,number>={
  coves:0x82e678,panta:0xc4e654,mines:0xffaa46,cristall:0x6ef0ff,gel:0xbef0ff,
  tron:0xff468c,exterior:0xffeca0,cripta:0x80cdca,fortalesa:0xdc8b91
};
type Picture=Phaser.GameObjects.Image;

export function loadLandmarks(scene:Phaser.Scene,_region:Region){
  if(scene.textures.exists(atlas))return;
  const path='world/landmarks';
  scene.load.atlas(atlas,assetURL(path+'.png'),assetURL(path+'.json'));
}

/** Keep Phaser objects proportional to the viewport, including the lights.
 * Cabin positions and chest animation use simulation time, never frame count. */
export class Landmarks{
  private readonly rails:Phaser.GameObjects.Graphics;
  private readonly sparks:Phaser.GameObjects.Graphics;
  private readonly pictures:Picture[]=[];
  private readonly lights:Picture[]=[];
  private readonly signs:Phaser.GameObjects.Text[]=[];
  private signed=0;
  private readonly opened=new Map<number,number>();
  private used=0;
  private lit=0;

  constructor(private readonly scene:Phaser.Scene,private readonly r:Region){
    this.rails=scene.add.graphics().setDepth(.1);
    this.sparks=scene.add.graphics().setDepth(.65);
  }

  private image(frame:string,x:number,y:number,originY=1){
    const i=this.used++;
    const node=this.pictures[i]??=this.scene.add.image(0,0,atlas,frame).setDepth(.4);
    if(node.frame.name!==frame)node.setFrame(frame);
    return node.clearTint().setOrigin(.5,originY).setPosition(Math.round(x),Math.round(y)).setVisible(true);
  }

  private glow(x:number,y:number,color:number,radius:number,alpha:number){
    const i=this.lit++;
    const light=this.lights[i]??=fieldLight(this.scene,.35);
    light.setPosition(x,y).setDisplaySize(radius*2,radius*2).setTint(color)
      .setAlpha(Math.min(alpha*.50,.38)).setVisible(true);
  }

  private liftSign(c:Cabin,stop:number,time:number){
    const status=cabinSignal(c,stop);
    const color=status==='ready'?0xaef8ca:0xf9cb72,x=c.x,g=this.sparks;
    const alpha=status==='incoming'&&!prefs.reduceMotion ? .76+.24*Math.cos(time*7) : 1;
    g.fillStyle(color,.10*alpha).fillRect(x-CABIN_HALF,stop-4,CABIN_HALF*2,4);
    for(let i=-CABIN_HALF;i<CABIN_HALF-4;i+=12)
      g.fillStyle(color,.9*alpha).fillRect(x+i,stop-2,7,2);
    for(const side of [-1,1]){
      const pole=x+side*(CABIN_HALF-3);
      g.fillStyle(0x171c2a,.9).fillRect(pole-3,stop-25,7,24).fillStyle(color,alpha).fillRect(pole-1,stop-24,3,7);
    }
    const label=status==='ready'?'ASCENSOR':
      status==='incoming'?'ESPERA AQUÍ · EN CAMÍ':'ASCENSOR · '+keyName('KeyG')+' CRIDA';
    this.stationLabel(x,stop-31,label,'#ffeabb');
  }

  private stationLabel(x:number,y:number,label:string,color:string){
    const i=this.signed++;
    const sign=this.signs[i]??=this.scene.add.text(0,0,'',{
      fontFamily:'system-ui,sans-serif',fontSize:'10px',fontStyle:'bold',align:'center',color,
      backgroundColor:'#141b27',padding:{x:6,y:3},stroke:'#101624',strokeThickness:1
    }).setOrigin(.5,1).setDepth(.8);
    if(sign.text!==label)sign.setText(label);
    if(sign.style.color!==color)sign.setColor(color);
    sign.setPosition(x,y).setVisible(true);
  }


  private lift(c:Cabin,top:number,time:number,marked:boolean){
    const {x,high,low}=c,g=this.rails,y=Math.round(c.y);
    // Only the visible part of long merged shafts is tessellated by Graphics.
    const bottom=top+360;
    const line=(u:number,a:number,b:number,w:number,color:number)=>{
      a=Math.max(a,top-5);b=Math.min(b,bottom+5);
      if(b>=a)g.fillStyle(color).fillRect(u-Math.floor(w/2),a,w,b-a+1);
    };
    if(c.ladder){
      for(const post of [x-15,x+15]){
        line(post,high-46,low,5,0x28201c);
        line(post-1,high-46,low,2,0x9b7247);
      }
      const start=high-38;
      for(let rung=start+18*Math.max(0,Math.ceil((top-5-start)/18));rung<Math.min(low,bottom+5);rung+=18){
        g.fillStyle(0x493122).fillRect(x-16,rung-1,33,4)
          .fillStyle(0xb38552).fillRect(x-15,rung-1,31,2);
      }
      return;
    }
    for(const side of [-1,1]){
      const post=x+side*58;
      line(post,high-52,low,4,0x2f2d3a);
      line(post-2,high-53,low,1,0x635549);
      line(post-side*3,high-49,y-1,2,0x725e4c);
      const start=high-36;
      g.fillStyle(0x937452);
      for(let bolt=start+48*Math.max(0,Math.ceil((top-4-start)/48));bolt<Math.min(low,bottom+4);bolt+=48)
        g.fillCircle(post,bolt,2);
      if(high-49>=top-8&&high-49<=bottom+8)
        g.fillStyle(0x282631).fillCircle(post,high-49,7).lineStyle(1,0xa38456).strokeCircle(post,high-49,5);
    }
    if(marked)for(const stop of c.stops)if(stop>=top-12&&stop<=bottom+44)this.liftSign(c,stop,time);
    if(y>=top-13&&y<=bottom){
      this.image('cabin',x,y,0);
      if(marked){
        this.sparks.lineStyle(2,0xaef8ca,.92).lineBetween(x-CABIN_HALF,y,x+CABIN_HALF,y);
        if(c.target!==c.y)for(const side of [-1,1]){
          const xx=x+side*(CABIN_HALF-10),dir=Math.sign(c.target-c.y);
          this.sparks.fillStyle(0xffcd6f,.95).fillTriangle(xx-4,y-8-dir*3,xx+4,y-8-dir*3,xx,y-8+dir*4);
        }
      }
    }
  }

  private chest(o:Landmark,i:number,t:number,cleared:boolean){
    const {x,y,reward}=o;
    const material=reward?.pairedSkill?'gold':reward?.kind==='weapon'?'iron':reward?.kind==='skill'?'gold':'wood';
    const color=reward?.curse?0xb06ce0:material==='iron'?0x6ec8ff:material==='gold'?0xffdc64:0xffbe5a;
    if(cleared&&!this.opened.has(i))this.opened.set(i,t);
    if(!cleared)this.opened.delete(i);
    const age=t-(this.opened.get(i)??t);
    const frame=!cleared?0:age<.09?1:age<.2?2:3;
    this.rails.fillStyle(ink,.79).fillEllipse(x,y,56,9).fillStyle(ink,.55).fillEllipse(x,y-2,38,7);
    this.image(material+'-'+frame,x,y+2).setTint(stoneMix(0xffffff,emberLight,.13));
    // Keep material colours readable; only the latch catches warm light.
    if(!cleared)this.sparks.fillStyle(brass,.44).fillRect(Math.round(x)-2,Math.round(y)-15,4,1);
    if(cleared){
      if(age<.6)this.glow(x,y-30,color,52-35*age,.68*(1-age/.6));
      return;
    }
    const phase=i*2.39,pulse=prefs.reduceMotion?1:.75+.25*Math.sin(t*3+phase);
    this.glow(x,y-20,stoneMix(color,emberLight,.29),45,.58*pulse);
    if(reward?.pairedSkill){
      // A dual latch distinguishes the option chest without another floating sign.
      this.sparks.fillStyle(0x66c7e8,.95).fillRect(x-9,y-17,4,4).fillStyle(0xa6e4b7,.95).fillRect(x+5,y-17,4,4);
    }
    if(reward?.curse){
      this.sparks.fillStyle(0x5c2a75).fillRect(x-12,y-19,24,2).lineStyle(2,0xe39cfd).lineBetween(x-12,y-19,x+12,y-19);
      this.sparks.lineStyle(1,0xd396fc).beginPath().moveTo(x,y-30).lineTo(x+4,y-25)
        .lineTo(x,y-20).lineTo(x-4,y-25).closePath().strokePath();
      this.glow(x,y-25,0xbe6ef5,22,.4+.25*Math.sin(t*4));
    }
    if(!prefs.reduceMotion)for(let j=0;j<3;j++){
      const a=t*1.65+j*2.1+phase,sx=Math.round(x+Math.cos(a)*20),sy=Math.round(y-28+Math.sin(a*1.3)*11);
      this.sparks.fillStyle(emberLight,.34+.34*Math.abs(Math.sin(a))).fillRect(sx,sy,2,2);
    }
  }

  draw(left:number,top:number,time:number,transit:Transit,cleared:Set<number>,steps:number[],solved:boolean,unlocked:boolean,hasExitKey=false){
    this.rails.clear();this.sparks.clear();this.used=this.lit=this.signed=0;
    const r=this.r,right=left+640,bottom=top+360;
    for(const c of transit.lifts){
      if(c.x>=left-76&&c.x<=right+76&&c.high-60<=bottom&&c.low+13>=top)this.lift(c,top,time,transit.walkable);
    }
    for(const c of r.climbs??[]){
      if(c.x<left-78||c.x>right+78)continue;
      for(const [stop,down] of [[c.high,true],[c.low,false]] as const){
        if(stop<top-12||stop>bottom+32)continue;
        // A quiet bronze wayfinding mark, distinct from the bright cabin.
        this.sparks.lineStyle(1,0xe9a56d,.8).lineBetween(c.x-10,stop-4,c.x+10,stop-4);
        // A visual landing edge, not a keyboard label or route instruction.
        const d=down?1:-1;
        this.sparks.lineStyle(1,0xe9a56d,.55).lineBetween(c.x-10,stop-4,c.x-14,stop-4+d*3)
          .lineBetween(c.x+10,stop-4,c.x+14,stop-4+d*3);
      }
    }
    const key=r.exitKey;
    if(key&&!hasExitKey&&key.x>=left-40&&key.x<=right+40&&key.y>=top-32&&key.y<=bottom+42){
      const {x,y}=key,g=this.sparks;
      const cy=Math.round(y-40+(prefs.reduceMotion?0:Math.sin(time*3)*2));
      // Brass pedestal and key silhouette; do not advertise its position
      // on the map or add a physics object to the corridor.
      this.glow(x,cy,0xffd18a,r.id===0?90:64,r.id===0?.97:.78);
      this.rails.fillStyle(ink,.7).fillEllipse(x,y,36,6)
        .fillStyle(0x302a31).fillRect(x-9,y-22,18,22)
        .fillStyle(0x715946).fillRect(x-14,y-25,28,5)
        .fillStyle(brass).fillRect(x-13,y-25,26,2)
        .fillStyle(0x9e774f).fillRect(x-10,y-4,20,3);
      g.fillStyle(ink).fillRect(x-12,cy-7,14,14).fillRect(x,cy-4,18,8)
        .fillRect(x+10,cy,8,7).fillStyle(0xffcc75).fillRect(x-10,cy-5,10,10)
        .fillRect(x,cy-2,16,4).fillRect(x+8,cy,3,4).fillRect(x+13,cy,3,5)
        .fillStyle(0x55391c).fillRect(x-7,cy-2,4,4)
        .fillStyle(0xfff0b5).fillRect(x-8,cy-5,6,1).fillRect(x+1,cy-2,14,1);
    }
    for(let i=0;i<r.objects.length;i++){
      const o=r.objects[i],{x,y}=o;
      if(x<left-150||x>right+150||y<top-150||y>bottom+210)continue;
      if(o.kind==='trap'||o.kind==='boss'||o.kind==='ambush')continue;
      if(r.secrets.some((s,j)=>!transit.found.has(j)&&inSecret(s,x/TILE,(y-1)/TILE)))continue;
      switch(o.kind){
        case 'chest':this.chest(o,i,time,cleared.has(i));break;
        case 'bench':
          this.image('bench-'+(Math.floor(time*8)%4),x,y);
          this.glow(x,y-20,0xffa455,84,prefs.reduceMotion?.44:.42+.03*Math.sin(time*8));
          break;
        case 'heart':
          if(!cleared.has(i)){
            const cy=y-26+Math.sin(time*3)*2;
            this.image('heart',x,cy,.5);
            this.glow(x,cy,0x50ff78,54+6*Math.sin(time*5),.95);
          }
          break;
        case 'portal':{
          const theme=r.exterior&&x>=r.exterior[0]*TILE&&x<r.exterior[1]*TILE?'exterior':r.theme;
          this.rails.fillStyle(ink,.74).fillEllipse(x,y,96,7);
          this.image('door-'+theme+'-'+Number(unlocked),x,y+2);
          this.glow(x,y-36,unlocked?accents[theme]:0xff4632,(unlocked?56:40)+4*Math.sin(time*3),unlocked?.7:.5);
          break;
        }
        case 'lore':{
          if(!transit.found.size||!o.id||(!solved&&(o.id==='return'||o.id==='vault')))break;
          if(enhancedSecret(r))break; // The illustrated shrine is rendered by SecretView.
          const active=solved||(o.id.startsWith('stone')&&steps.includes(Number(o.id.slice(5))));
          this.image(o.id+'-'+r.id+'-'+Number(active),x,y);
          break;
        }
      }
    }
    for(let i=0;i<r.secrets.length;i++){
      if(transit.found.has(i))continue;
      const [tx,ty]=r.secrets[i].mouth,x=tx*TILE+TILE/2,y=ty*TILE;
      if(x>=left-16&&x<=right+16&&y>=top&&y<=bottom+TILE*3)this.image('wall-'+r.id,x,y);
    }
    for(let i=this.used;i<this.pictures.length;i++)this.pictures[i].setVisible(false);
    for(let i=this.lit;i<this.lights.length;i++)this.lights[i].setVisible(false);
    for(let i=this.signed;i<this.signs.length;i++)this.signs[i].setVisible(false);
  }
}
