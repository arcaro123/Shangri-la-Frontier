import {jambShape} from './king-meadow-art';
import type Phaser from 'phaser';
import {wallFallTime,type KingPassage} from '../world/king-passage';

const clamp=(t:number)=>Math.max(0,Math.min(1,t));
const rnd=(i:number)=>((Math.imul(i+43,17859749)>>>10)&127)/127;
type Pt={x:number;y:number};
const warm=[0x635a51,0x756858,0x574e48,0x756958,0x6a5a51,0x58514a];
const face=(g:Phaser.GameObjects.Graphics,pts:Pt[],color:number,alpha=1)=>g.fillStyle(color,alpha).fillPoints(pts,true);
type Strike={x:number;y:number;age:number};

/** The grass and atmosphere are behind the rampart; the near rim of the
 * breach, individual stones and their dust stay on the game world plane. */
export function drawKingPassage(g:Phaser.GameObjects.Graphics,gate:KingPassage,age:number,hits:number,reduced=false,hit?:Strike,time=0){
  const {x,floor,width,height}=gate, right=x+414;
  const p=(u:number,v:number)=>({x:Math.round(x+u*(right-x)),y:Math.round(floor-v)});
  const reveal=age<0?0:clamp(age/.48),top=floor-height;
  if(reveal>0){
    // A rough grass-and-earth lip meets the existing collision floor. The
    // distance is a separate natural plate, not a row of animated triangles.
    const earth=[p(.03,-1),p(.08,1),p(.13,2),p(.22,0),p(.35,2),p(.54,2),p(.75,3),p(1,3),p(1,-7),p(.03,-5)];
    face(g,earth,0x4a4332,.96*reveal);
    for(let i=0;i<76;i++){
      const u=(i+rnd(i))/75,tx=p(u,0).x;
      const base=floor+1-(u*3+2*rnd(i+43)),h=2+5*rnd(i*2+86)*(i%9===1?1.4:1);
      const sway=reduced?0:Math.sin(time*1.1-u*9)*h*.11;
      if(u>.07&&rnd(i+317)>.18){
        g.lineStyle(1,[0x777e47,0x595f3a,0x39452a,0x8c855a][i%4],(.44+rnd(i+7)*.4)*reveal)
          .lineBetween(tx,base,tx+sway+(i%3)-1,base-h);
      }
    }
    // Small rounded gravel and moss in the transition between interior and exterior.
    for(let i=0;i<25;i++){
      const tx=x+10+rnd(i+122)*168,w=2+rnd(i+59)*5;
      g.fillStyle(i%3===0?0x8e816b:0x5a5945,(.63+reveal*.26)).fillEllipse(tx,floor+rnd(i)*4-2,w,1+w*.24);
    }
  }
  const jamb=jambShape.map(([u,v])=>p(u,v));
  if(reveal>0){
    for(let i=1;i<jamb.length;i++){
      const a=jamb[i-1],b=jamb[i];
      g.lineStyle(1,i%2?0xa38d70:0x887568,.74).lineBetween(a.x,a.y,b.x,b.y);
      if(i%3!==0)
        g.lineStyle(1,0x352c36,.65).lineBetween(a.x-6,a.y-2,a.x,a.y);
    }
    for(let i=0;i<24;i++){
      const tx=x+11+i*5,alpha=(1-i/25)*.36;
      g.fillStyle(0xb69b77,alpha).fillRect(tx-110,floor-3,5,3);
    }
  }
  if(age<0)g.fillStyle(0x252229).fillRect(x,top,width,height);
  const local=(u:number,v:number):Pt=>({x:x+u,y:top+v});
  const get=(row:number,col:number,u:number,v:number,center:number,delay=0)=>{
    const a=age<0?0:Math.max(0,age-delay),seed=row*3+col;
    const origin=(row+.5)*height/12;
    if(reduced)return local(u,Math.min(height-9,origin+a*a*440)+(v-origin));
    const lateral=(-35+84*rnd(seed))*a;
    const base=height-10-(seed%4)*1.5,dy=origin-(24+52*rnd(seed+50))*a+590*a*a;
    // Each stone detaches about a different broken edge. Dirt and stones
    // are separate; heavy pieces settle against the surface rather than below it.
    const tilt=(rnd(seed+155)-.5)*4.9*Math.min(.55,a),s=Math.sin(tilt),c=Math.cos(tilt);
    const dx=u-center,rel=v-origin;
    return local(center+lateral+dx*c-rel*s,Math.min(dy,base)+dx*s+rel*c);
  };
  for(let row=0;row<12;row++){
    const seam=(i:number)=>i*height/12+(i===0||i===12?0:(rnd(i+53)-.5)*7);
    const y=seam(row),dy=seam(row+1)-y;
    const cuts=[0,12+Math.floor(rnd(row+5)*17),35+Math.floor(rnd(row+43)*14),width];
    for(let col=0;col<3;col++){
      const seed=row*3+col, l=cuts[col],r=cuts[col+1],delay=.05+(.55-y/height*.46)*rnd(seed+90);
      if(age>=delay&&age>.48+(1-rnd(seed+19))*.35)continue;
      if(age<0&&hits>=2&&col===0&&[8,9].includes(row)&&rnd(seed)>.46){
        // Spalled corner of the lowest course exposes the fractured core.
        g.fillStyle(0x201e24).fillRect(x+l,top+y,r-l,dy);continue;
      }
      const q=(u:number,v:number)=>get(row,col,u,v,(l+r)/2,delay);
      const nib=2+2*rnd(seed+13),ridge=1+rnd(seed+90)*2;
      const points=[q(l+.6,y+nib+1),q(l+nib,y+ridge),q(r-nib,y+ridge*.64),q(r-.4,y+4+rnd(seed+88)*3),
        q(r-1-rnd(seed)*3,y+dy-2),q(l+2+rnd(seed+76)*3,y+dy-1),q(l+.2,y+dy-5)];
      face(g,points,warm[seed%warm.length]);
      // Thin bevel catches oblique light; darker outer face carries weight.
      face(g,[points[4],points[5],q(l+4,y+dy-5),q(r-3,y+dy-5)],0x3f3834,.63);
      face(g,[points[1],points[2],q(r-4,y+5+rnd(seed+12)*3),q(l+4,y+5)],0xa7997e,.31);
      g.lineStyle(1,0x998874,.60).strokePoints(points.slice(0,3))
        .lineStyle(1.5,0x3c3431,.65).strokePoints(points.slice(3,6));
      for(let k=0;k<15;k++){
        const d=q(l+3+(r-l-7)*rnd(seed*17+k),y+5+(dy-9)*rnd(k+seed*3));
        g.fillStyle([0x96836a,0x4b423a,0x8b7b68,0x71624e,0x484739][k%5],.26+rnd(seed+k*17)*.40)
         .fillRect(d.x,d.y,.65+2.2*rnd(k+seed),.75+1.3*rnd(k+seed+377));
      }
      if(row>=8&&seed%3===0){
        const p=q(l+5,y+dy-4);
        g.fillStyle(0x646348,.54).fillEllipse(p.x+2,p.y,5,3);
      }
    }
  }
  if(age<.36&&hits>0){
    const paths=hits>=2?[[11,216,21,187,13,170,34,144,26,118,48,93,39,65,56,45,48,17],
      [34,144,48,155,60,177],[26,118,10,106,5,85],[21,187,36,201,57,195]] :
      [[10,184,22,171,17,159,30,149,27,135],[22,171,38,172,54,164]];
    for(const path of paths){
      const ps=Array.from({length:path.length/2},(_,i)=>local(path[i*2],path[i*2+1]));
      const alpha=1-clamp(Math.max(0,age)/.36);
      g.lineStyle(hits>=2?2.45:1.55,0x2c2625,.92*alpha).strokePoints(ps)
        .lineStyle(1,0x9b8973,.40*alpha).strokePoints(ps.map(v=>({x:v.x+1,y:v.y+1})));
    }
  }
  if(age>=0){
    for(let i=0;i<22;i++){
      const t=clamp((age-.37)/.48),u=i%9/9,tx=x-19+u*116+rnd(i)*13;
      const w=4+12*rnd(3*i+112),h=2+7*rnd(i+77)*(1-Math.abs(.4-u)*.6),y=floor+1-(i<9?3*rnd(i):0);
      const points=[{x:tx-w*.48,y:y-h*.5*t},{x:tx-w*.12,y:y-h*t},{x:tx+w*.31,y:y-h*.67*t},
        {x:tx+w*.53,y:y-h*.22*t},{x:tx+w*.29,y:y+1},{x:tx-w*.34,y:y+1}];
      face(g,points,warm[i%warm.length],t);
      face(g,[points[4],points[5],{x:tx-w*.32,y:y-h*.25*t},{x:tx+w*.33,y:y-h*.22*t}],0x37302e,t*.67);
      g.lineStyle(1,0xa0927a,t*.5).strokePoints(points.slice(0,3));
      if(i%3===0)g.fillStyle(0x4c4940,t*.51).fillEllipse(tx,y-h*.42*t,w*.34,1);
    }
    if(!reduced&&age<wallFallTime)for(let i=0;i<28;i++){
      const t=clamp((age-.018*i)/.63),spread=10+93*rnd(i+2);
      if(t<=0||t>=1)continue;
      g.fillStyle(i%4?0xbb9f88:0xeee0bf,(1-t)*.17)
        .fillEllipse(x+width/2+(rnd(i+56)-.5)*spread*(1+t),floor-9-t*(22+55*rnd(i+1)),3+15*t,3+7*t);
    }
  }
  if(hit&&!reduced&&hit.age<.35)for(let i=0;i<11;i++){
    const t=hit.age,xx=hit.x-(23+134*rnd(i+28))*t,yy=hit.y-(41+94*rnd(i))*t+320*t*t;
    const d=1+rnd(i+81)*3;
    face(g,[{x:xx,y:yy-d},{x:xx+d,y:yy},{x:xx-1,y:yy+d},{x:xx-d,y:yy+1}],warm[i%warm.length],1-t/.35);
  }
}
