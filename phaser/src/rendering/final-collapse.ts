import {collapseTimes as k,finalCollapseFrame} from './final-collapse-timing';
import type Phaser from 'phaser';

export type CollapsePoint={x:number;floor:number};
type CrownPoint={x:number;y:number};
type Actor=Phaser.GameObjects.Sprite|Phaser.GameObjects.Image;
const clamp=(t:number)=>Math.max(0,Math.min(1,t));
const smooth=(t:number)=>{const u=clamp(t);return u*u*(3-2*u)};
const px=(n:number)=>Math.round(n);
const noise=(i:number)=>((Math.imul(i+31,1140671485)>>>16)&255)/255;

/** Presentation only: the expedition owns input, damage and checkpointing. */
export function playFinalCollapse(
 scene:Phaser.Scene,point:CollapsePoint,onDone:()=>void,reduced=false,
 hero?:Phaser.GameObjects.Sprite,crown?:CrownPoint,weapon?:Phaser.GameObjects.Image,
 frameKing?:(pose:{study:number;reach:number;recoil:number})=>CrownPoint|undefined,
 holdShot?:()=>void,jumpPose?:(progress:number,descending:boolean,grounded:boolean)=>void,
):()=>void{
 const {x,floor}=point;
 const camera=scene.cameras.main;
 const terrain=scene.add.graphics().setDepth(.79);
 const light=scene.add.graphics().setDepth(4.4);
 const curtain=scene.add.graphics().setDepth(100);
 const actors=[hero,weapon].filter((actor):actor is Actor=>!!actor).map(actor=>({
  actor,x:actor.x,y:actor.y,alpha:actor.alpha,visible:actor.visible,
 }));
 const full=k.end,castAt=k.fire,impactAt=k.impact,breakAt=k.fail,fadeAt=k.fade;
 let elapsed=0,stopped=false,clean=false,castPoint:CrownPoint|undefined;
 let cx=crown?.x??x-128,cy=crown?.y??floor-18;
 const bolt=(u:number)=>{
  const left=1-u,arch=Math.min(cy,floor)-Math.min(148,39+Math.abs(x-cx)*.15);
  return {x:left*left*left*cx+3*left*left*u*(cx+(x-cx)*.26)+3*left*u*u*(cx+(x-cx)*.78)+u*u*u*x,
   y:left*left*left*cy+3*left*left*u*arch+3*left*u*u*arch+u*u*u*floor};
 };
 const shadow=0x0d0e16,stone=0x514145,edge=0x897969,amber=0xecc298,gold=0xf5dfbd;
 const cleanup=()=>{
  if(clean)return;clean=true;
  scene.events.off('update',tick);scene.events.off('shutdown',cleanup);
  for(const a of actors){
   if(a.actor.scene)a.actor.setPosition(a.x,a.y).setAlpha(a.alpha).setVisible(a.visible);
  }
  terrain.destroy();light.destroy();curtain.destroy();
 };
 const tick=(_time:number,delta:number)=>{
  if(stopped)return;
  elapsed=Math.min(full,elapsed+Math.min(80,Math.max(0,delta)));
  const t=elapsed,frame=finalCollapseFrame(t,reduced);
  const {open}=frame, charge=frame.reach*(1-smooth((t-castAt)/110)),pre=frame.fractures;
  const radius=px(16+98*open);
  terrain.clear();light.clear();curtain.clear();
  if(t<350)holdShot?.();
  const socket=frameKing?.(frame)??crown;
  if(crown)terrain.fillStyle(0x231821,.68).fillEllipse(crown.x-32,floor-1,135,9);
  if(socket){
   if(t>=castAt)castPoint??=socket;
   ({x:cx,y:cy}=castPoint??socket);
  }
  if(charge>0){
   const ox=px(cx),oy=px(cy);
   light.fillStyle(0x9d3e48,charge*.20).fillEllipse(ox,oy,44+18*charge,29);
   light.lineStyle(1,amber,charge*.72).strokeEllipse(ox,oy,17+12*charge,11+6*charge);
   light.fillStyle(gold,charge*.92).fillRect(ox-2,oy-2,4,4);
  }
  if(t>=castAt&&t<=impactAt+48){
   // The head and the sampled trail share one path: source, flight, floor impact.
   const u=clamp((t-castAt)/(impactAt-castAt));
   const alpha=1-smooth((t-impactAt)/48),head=bolt(u);
   let last=bolt(Math.max(0,u-(reduced?.15:.24)));
   for(let i=1;i<=12;i++){
    const f=i/12,next=bolt(Math.max(0,u-(reduced?.15:.24)*(1-f)));
    light.lineStyle(4+f*7,0xa33b47,alpha*f*.44).lineBetween(px(last.x),px(last.y),px(next.x),px(next.y))
      .lineStyle(2+f*2,amber,alpha*f*.92).lineBetween(px(last.x),px(last.y),px(next.x),px(next.y));
    last=next;
   }
   light.fillStyle(gold,alpha*.90).fillEllipse(px(head.x),px(head.y),12,8);
  }
  if(open>0){
   const view=camera.worldView;
   const y2=Math.max(floor+256,view.bottom+16);
   const cut=[
    [0,0],[4,6],[-4,13],[11,22],[7,38],[18,56],[8,73],[16,97],[12,121],[4,144],[9,173],[-4,214],[-9,y2-floor],
   ] as const;
   const lip=(side:number)=>cut.map(([dx,dy],i)=>({
    x:x+side*(radius-dx+(i>0?4*(noise(i*9+side)-.5):0)),y:floor+dy+1}));
   const a=lip(-1),b=lip(1);
   terrain.fillStyle(shadow,Math.min(1,open*5)).fillPoints([...a,...b.slice().reverse()],true);
   for(const [side,pts] of [[-1,a],[1,b]] as const){
    const rubble=pts.map((v,i)=>({x:v.x+side*(4+noise(i*13+side)*15),y:v.y+noise(i+31)*3}));
    // Occluded earth and broken inner stone remain visible on the rim.
    terrain.fillStyle(0x30252b,open*.94).fillPoints([...pts,...rubble.slice().reverse()],true);
    for(let i=1;i<pts.length;i++){
     const v=pts[i],pr=pts[i-1],s=rubble[i],q=rubble[i-1];
     terrain.fillStyle([0x67544b,0x45323a,0x504048,0x382a30][i%4],open*.82)
      .fillPoints([pr,v,s,q],true);
     if(i<10&&i%3!==0)
      terrain.lineStyle(i%2+1,edge,(1-i/12)*open*.43).lineBetween(pr.x,pr.y,v.x,v.y);
     if(i%2===0)terrain.lineStyle(1,0x1e1a20,open*.62).lineBetween(v.x,v.y,s.x,s.y);
    }
   }
   for(let i=0;i<15;i++){
    const offset=-97+i*14;
    if(Math.abs(offset)>radius+9)continue;
    const local=clamp((t-breakAt-32-140*noise(i))/610);
    const dx=reduced?0:Math.sign(offset)*local*24;
    const xx=px(x+offset+dx),y=px(floor+2+local*local*270);
    const w=12+px(noise(i+19)*10),h=10+px(noise(i+7)*14);
    const alpha=(1-local*.68)*Math.min(1,open*4);
    const pts=[{x:xx,y:y+4},{x:xx+w*.39,y},{x:xx+w,y:y+2+local*12},
     {x:xx+w-2,y:y+h},{x:xx+w*.32,y:y+h+3},{x:xx-3,y:y+h*.7}];
    terrain.fillStyle(stone,alpha).fillPoints(pts,true)
      .lineStyle(2,edge,alpha*.85).strokePoints(pts.slice(0,3));
    terrain.fillStyle(shadow,alpha*.58).fillTriangle(xx+w*.32,y+h+3,xx+w,y+h,xx+w,y+5);
    for(let grain=0;grain<5;grain++){
     terrain.fillStyle(grain%2?edge:shadow,alpha*.32).fillRect(
      xx+w*(.1+.60*noise(i*8+grain)),y+h*(.20+.57*noise(i*7+grain+29)),1+noise(grain+i),1);
    }
   }
  }
  if(t>=impactAt&&t<impactAt+150){
   const f=1-(t-impactAt)/150;
   light.fillStyle(amber,f*.32).fillEllipse(x,floor+1,36+(1-f)*38,11)
    .fillStyle(gold,f*.8).fillRect(x-4,floor-3,8,4);
  }
  if(pre>.12&&open<.82){
   for(const side of [-1,1]){
    let x0=x,y0=floor+2;
    for(let i=1;i<=9;i++){
     if(i/10>pre)break;
     const x1=px(x+side*(i*13+noise(i)*8)),y1=px(floor+2+noise(i*3+side)*13);
     light.lineStyle(2.4+1.4*noise(i*19),shadow,.83*(1-open)).lineBetween(x0,y0,x1,y1)
       .lineStyle(1,edge,(.35+.19*pre)*(1-open)).lineBetween(x0,y0-1,x1,y1-1);
     if(i%2===0)light.lineStyle(2,shadow,.92*(1-open)).lineBetween(x1,y1,x1+side*7,y1+12);
     x0=x1;y0=y1;
    }
   }
  }
  if(open>0&&!reduced){
   for(let i=0;i<18;i++){
    const a=clamp((t-breakAt-150*noise(i+55))/710),travel=22+60*noise(i+31);
    if(a<=0||a>=1)continue;
    light.fillStyle(i%4===0?amber:edge,.33*(1-a)).fillRect(
      px(x+(noise(i+19)-.5)*(radius+a*travel)),px(floor+5+103*a*a-47*a),i%4===0?2:3,2);
   }
  }
  if(t>=k.jump)jumpPose?.(t<k.land?frame.air:frame.fall,t>=(k.jump+k.land)/2,t>=k.land&&t<k.fail);
  for(const a of actors){
   const held=a.actor===weapon;
   const lift=held?Math.sin(frame.air*Math.PI)*5:0;
   a.actor.setPosition(a.x,px(a.y+frame.y-lift)).setAlpha(a.alpha*(1-smooth((frame.fall-.66)/.34)));
  }
  if(t>fadeAt){
   const v=camera.worldView,alpha=smooth((t-fadeAt)/(full-fadeAt));
   curtain.fillStyle(0x070b13,alpha).fillRect(v.x-4,v.y-4,v.width+8,v.height+8);
  }
  if(t>=full){stopped=true;scene.events.off('update',tick);onDone();}
 };
 scene.events.on('update',tick);scene.events.once('shutdown',cleanup);
 tick(0,0);
 return ()=>{stopped=true;cleanup()};
}
