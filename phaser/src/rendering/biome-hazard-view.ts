import {cartLantern,cartLightAt} from './cart-lantern';
import type Phaser from 'phaser';
import {cartInsideMouth,cartLampFloor,cartLampActive,cartLamps,pendulumPosition,trackHeight,type BiomeHazards,type BiomeHazard} from '../world/biome-hazards';

type G=Phaser.GameObjects.Graphics;
const poly=(g:G,c:number,pts:number[][],alpha=1)=>g.fillStyle(c,alpha).fillPoints(pts.map(([x,y])=>({x,y})),true);
const rim=(g:G,x:number,y:number,r:number,c:number,a:number)=>g.lineStyle(1,c,a).strokeCircle(x,y,r);
function masonry(g:G,x:number,y:number,w:number,h:number,stone:number){
  poly(g,0x15191e,[[x-w,y],[x-w,y-h*.65],[x-w*.72,y-h*.89],[x-w*.36,y-h],[x+w*.48,y-h],[x+w*.82,y-h*.87],[x+w,y-h*.68],[x+w,y]]);
  g.lineStyle(4,stone).strokePoints([{x:x-w,y},{x:x-w,y:y-h*.65},{x:x-w*.72,y:y-h*.89},{x:x-w*.36,y:y-h},{x:x+w*.48,y:y-h},{x:x+w*.82,y:y-h*.87},{x:x+w,y:y-h*.68},{x:x+w,y}],false);
  for(const d of [-1,1])for(let i=0;i<4;i++)g.fillStyle(stone,.55).fillRect(x+d*w-4,y-i*10-5,8,2);
}
function crystal(g:G,x:number,y:number,s:number,lit:boolean,n:number){
  const w=Math.round(s*.38);
  poly(g,lit?0x546f98:0x313958,[[x-w,y],[x+w,y],[x+w*.69,y+s*.42],[x+n,y+s],[x-w*.6,y+s*.59]]);
  poly(g,lit?0xa9dfe9:0x769dbf,[[x-w*.75,y],[x+2,y],[x+n,y+s],[x-w*.54,y+s*.47]]);
  poly(g,lit?0xe4fdff:0x9fcddd,[[x-3,y+1],[x+3,y],[x+n,y+s*.78]]);
}
export class BiomeHazardView{
  private readonly ground:G;
  private readonly fronts:G;
  constructor(scene:Phaser.Scene){
    this.ground=scene.add.graphics().setDepth(-.7);
    this.fronts=scene.add.graphics().setDepth(1.05);
  }
  draw(h:BiomeHazards,l:number,t:number,quiet:boolean){
    const g=this.ground.clear(),fg=this.fronts.clear(),time=quiet?0:h.clock;
    for(const o of h.items){
      const visible=(x:number,y:number,f=100)=>x>=l-f&&x<=l+640+f&&y>=t-340&&y<=t+445;
      if(o.track){
        if(Math.max(o.x,o.track.end)<l-100||Math.min(o.x,o.track.end)>l+740||
          Math.max(...o.track.ys)<t-180||Math.min(...o.track.ys)>t+445)continue;
        this.track(g,fg,o,time,visible,l);continue;
      }
      if(!visible(o.x,o.y))continue;
      const {x,y,roof,size,state,span}=o;
      if(o.kind==='acid'){
        const left=x-span/2,right=x+span/2;
        // Dark wet stone rim and a bright meniscus that matches the actual contact width.
        poly(fg,0x26301f,[[left-4,y-2],[left+3,y-9],[left+12,y-11],[right-11,y-11],[right-3,y-7],[right+4,y-2],[right-5,y+1],[left+5,y+1]]);
        poly(fg,0x658427,[[left,y-3],[left+8,y-8],[right-9,y-8],[right,y-4],[right-7,y],[left+6,y]]);
        poly(fg,0x9bbd37,[[left+3,y-4],[left+12,y-7],[right-10,y-7],[right-3,y-4],[right-11,y-2],[left+12,y-2]]);
        fg.fillStyle(0xd1e879,.9).fillRect(left+9,y-6,9,1).fillRect(right-20,y-5,13,1);
        for(let i=0;i<5;i++){
          const ox=Math.round(left+8+i*(span-16)/4),phase=(time*.9+i*.39+(x%31)/31)%1;
          const yy=y-4-Math.round(phase*13);
          if(quiet||phase<.74){
            rim(fg,ox,quiet?y-5-(i%2)*3:yy,i%3===0?3:2,0xd4e982,quiet?.67:.88-phase*.5);
            if(i%2===0)fg.fillStyle(0xe2efad,.84).fillRect(ox,quiet?y-8:yy-2,1,1);
          }
        }
      }else if(o.kind==='crystal'){
        if(state==='idle'||state==='warning'){
          g.fillStyle(0x29354d).fillRect(x-size*.6,roof-2,size*1.2,5);
          const tremble=state==='warning'&&!quiet?Math.round(Math.sin(o.time*48)):0;
          crystal(fg,x+tremble,roof,size,state==='warning',o.x%9-4);
          if(state==='warning'){
            for(let i=0;i<7;i++)fg.fillStyle(0xbde9ec,.64).fillRect(x-13+i*4,y-2,2,1);
            for(let i=0;i<6;i++)fg.fillStyle(0xd0f9f8,.8).fillRect(x-11+i*4,roof+7+(o.time*110+i*8)%58,2,2);
          }
        }else if(state==='moving'){
          crystal(fg,x,o.py,size,true,1);
          if(!quiet)for(let i=0;i<6;i++)fg.fillStyle(0x84b9d1,.47).fillRect(x+6*Math.cos(i),o.py-i*5,2,3);
        }else if(o.time<.9){
          for(let i=0;i<9;i++){
            const cx=x+(i-4)*(2+o.time*11),cy=y-Math.max(4,Math.sin(i+1)*o.time*30);
            poly(fg,i%2?0xb7e6ea:0x648399,[[cx-3,cy],[cx+1,cy-5],[cx+4,cy]]);
          }
        }
      }else if(o.kind==='dark'){
        const torch=x-span+14, fade=Math.min(1,o.time*.87),lit=o.used;
        // Mobile readability: darkness lives along the ground, never on the camera/HUD.
        if(!lit)for(let i=0;i<12;i++){
          const dx=(i-5.5)*12,spread=.44+fade*.56,hh=12+(1+Math.sin(i*1.7+x+time*2))*7+fade*29;
          g.fillStyle(0x101027,.48+fade*.34).fillEllipse(x+dx*spread,y-hh/2,24,hh);
          g.fillStyle(0x534060,.15+fade*.13).fillEllipse(x+dx*spread,y-hh*.42,16,hh*.55);
        }
        g.fillStyle(0x41392e).fillRect(torch-11,y-5,22,5).fillRect(torch-3,y-28,6,24)
          .fillStyle(0x92725a).fillRect(torch-8,y-38,16,11).fillStyle(0x292a30).fillRect(torch-5,y-36,10,7);
        if(lit){
          for(let i=4;i>=1;i--)g.fillStyle(0xffaf54,.065).fillEllipse(torch,y-36,i*65,i*34);
          poly(fg,0xef9043,[[torch-6,y-32],[torch-2,y-43],[torch+1,y-47],[torch+5,y-35],[torch+3,y-30]]);
          fg.fillStyle(0xffdf8f).fillRect(torch-1,y-40,3,7);
          g.fillStyle(0xffb95d,.26).fillEllipse(x,y-2,span*1.7,6);
        }else fg.fillStyle(0xedd289,.72).fillRect(torch-1,y-33,2,2);
      }else if(o.kind==='pendulum'){
        const [px,py]=pendulumPosition(o),len=Math.hypot(px-x,py-roof);
        const dx=(px-x)/len,dy=(py-roof)/len;
        const at=(u:number,v:number)=>({x:Math.round(px+dy*u+dx*v),y:Math.round(py-dx*u+dy*v)});
        const shape=(c:number,points:number[][])=>poly(fg,c,points.map(([u,v])=>{const p=at(u,v);return [p.x,p.y]}));
        g.fillStyle(0x30292b).fillRect(x-14,roof-4,28,8)
          .fillStyle(0x827564).fillRect(x-13,roof,26,3)
          .fillStyle(0xa58d6f).fillRect(x-10,roof+2,3,3).fillRect(x+7,roof+2,3,3);
        fg.fillStyle(0x2a252b).fillRect(x-6,roof+3,12,9);
        fg.lineStyle(2,0xa18b72).strokeCircle(x,roof+7,4);
        if(o.state==='warning'){
          fg.fillStyle(0xd3764f,.22).fillEllipse(x,y-2,102,7)
            .fillStyle(0xffbf79,.8).fillRect(x-18,y-5,36,2)
            .fillStyle(0xffb16d).fillRect(x-2,roof+5,4,4);
        }
        for(let i=10;i<len-11;i+=7){
          const q=at(0,i-len),wide=Math.floor((i-10)/7)%2===0;
          const pts=[at(wide?-3:-1,i-len-4),at(wide?3:1,i-len-4),at(wide?3:1,i-len+3),at(wide?-3:-1,i-len+3)];
          fg.fillStyle(0x312a2d).fillPoints(pts,true);
          fg.lineStyle(1,wide?0xb5a18a:0x817467).strokePoints(pts,true);
          fg.fillStyle(0x342e31).fillRect(q.x,q.y-1,1,3);
        }
        shape(0x28252a,[[-5,-20],[5,-20],[8,-13],[17,-10],[21,0],[16,12],[9,17],[-10,17],[-17,11],[-21,1],[-17,-10],[-8,-13]]);
        shape(0x6a5750,[[-15,-8],[-6,-11],[8,-11],[15,-8],[18,1],[13,11],[7,14],[-8,14],[-15,8],[-18,1]]);
        shape(0x988474,[[-15,-8],[-6,-11],[8,-11],[15,-8],[17,-3],[-13,-2],[-18,1]]);
        shape(0x4a3e3d,[[-15,7],[12,7],[17,2],[13,11],[7,14],[-8,14]]);
        shape(0xba9e70,[[-3,-14],[4,-14],[5,11],[-3,13]]);
        shape(0x7f6249,[[-3,-13],[0,-13],[1,11],[-3,13]]);
        for(const [u,v] of [[-12,2],[12,2],[1,7],[0,-16]]){
          const p=at(u,v);
          fg.fillStyle(0x3e3130).fillRect(p.x-1,p.y-1,3,3).fillStyle(0xd2b99a).fillRect(p.x-1,p.y-1,1,1);
        }

      }
    }
  }
  private track(g:G,fg:G,o:BiomeHazard,time:number,visible:(x:number,y:number,f?:number)=>boolean,l:number){
    const tr=o.track!,cart=o.kind==='cart',lantern=cartLantern(o);
    const light=(x:number,y:number)=>lantern?cartLightAt(lantern,x,y):0;
    if(tr.tunnels){
      for(const x of [tr.start,tr.end]){
        const y=trackHeight(tr,x);
        if(!visible(x,y))continue;
        // Portal faces in the wall. Timbers carry the masonry and rails run underneath.
        masonry(g,x,y,32,63,0x76645a);
        g.fillStyle(0x171719).fillRect(x-25,y-36,50,35)
          .fillStyle(0x362b28).fillRect(x-27,y-39,5,39).fillRect(x+22,y-39,5,39)
          .fillStyle(0x7d604a).fillRect(x-29,y-44,58,7)
          .fillStyle(0x9a7858).fillRect(x-29,y-44,58,2).fillRect(x-26,y-36,2,33).fillRect(x+22,y-36,2,33)
          .fillStyle(0x473733).fillRect(x-26,y-38,4,4).fillRect(x+21,y-38,4,4);
        for(const side of [-1,1]){
          const xx=x+side*24;
          for(let yy=y-39;yy<y-5;yy+=6){
            const glow=light(xx,yy+3);
            if(glow>.025)g.fillStyle(0xd99154,glow*.53).fillRect(xx-2,yy,5,6)
              .fillStyle(0xffc680,glow*.65).fillRect(xx+(lantern!.x>xx?2:-2),yy,1,6);
          }
        }
        const glow=cartLampActive(o,x);
        if(glow)g.fillStyle(0xf1853d,.19).fillEllipse(x,y-20,49,32);
        g.fillStyle(glow?0xffbb60:0x554633).fillRect(x-4,y-56,8,4);
      }
      for(const x of cartLamps(tr)){
        const y=cartLampFloor(tr,x);
        if(!visible(x,y))continue;
        const lit=cartLampActive(o,x);
        if(lit)g.fillStyle(0xff9439,.15).fillEllipse(x,y-49,49,36)
          .fillStyle(0xffb54d,.2).fillEllipse(x,y-48,28,21);
        g.fillStyle(0x272327).fillRect(x-6,y-8,12,5).fillRect(x-2,y-46,4,39)
          .fillStyle(0x695447).fillRect(x-2,y-44,1,37)
          .fillStyle(0x252229).fillRect(x-7,y-56,14,13)
          .fillStyle(0x8e6e52).fillRect(x-8,y-57,16,2).fillRect(x-6,y-44,12,2)
          .fillStyle(lit?0xe88430:0x594634).fillRect(x-4,y-54,8,8);
        if(lit)g.fillStyle(0xffdb8b).fillRect(x-2,y-53,4,6);
        for(let yy=y-46;yy<y-8;yy+=5){
          const shine=light(x,yy+2);
          if(shine>.025)g.fillStyle(0xffbe75,shine*.77)
            .fillRect(x+(lantern!.x>x?0:-2),yy,2,Math.min(5,y-8-yy));
        }
      }
    }else if(visible(o.x,o.y)){
      masonry(g,o.x,o.y,cart?28:37,cart?59:74,cart?0x4c4941:0x61434a);
      const c=o.state==='warning'?0xffd494:0xa27b56;
      g.fillStyle(0x453531).fillRect(o.x-o.dir*18,o.y-43,6,12).fillStyle(c).fillRect(o.x-o.dir*17,o.y-41,4,5);
      if(o.state==='warning')g.fillStyle(0xec8b45,.21).fillCircle(o.x-o.dir*17,o.y-39,14);
    }
    const min=Math.min(tr.start,tr.end),max=Math.max(tr.start,tr.end);
    if(cart){
      const from=Math.max(min-13,Math.floor(l-70)),to=Math.min(max+15,Math.ceil(l+710));
      if(to>from){
        // Trestles end in rock, not mid-air. Beams and both rails use the
        // exact same profile as the wheels, including the flat approaches.
        let prior:{x:number;y:number;floor:number}|undefined;
        for(let x=min-10;x<max+15;x+=16){
          const y=trackHeight(tr,x),floor=cartLampFloor(tr,x);
          if(x<from-20||x>to+20)continue;
          if(floor-y>4){
            fg.fillStyle(0x392d29).fillRect(x-4,y-3,8,floor-y+4)
              .fillStyle(0x81624c).fillRect(x-3,y-3,3,floor-y+3)
              .fillStyle(0x4c3b32).fillRect(x-7,floor-3,14,4);
            const wood=light(x,y-2);
            if(wood>.04)fg.fillStyle(0xe4a167,wood*.75).fillRect(x-2,y-3,3,Math.min(floor-y+2,12));
            if(prior&&prior.floor-prior.y>12)
              fg.lineStyle(3,0x554237).lineBetween(prior.x,prior.floor-5,x,y+2);
          }
          prior={x,y,floor};
          fg.fillStyle(0x755441).fillRect(x,y-11,6,9)
            .fillStyle(0xa17553).fillRect(x,y-11,6,1);
        }
        const path=(offset:number,width:number,color:number)=>{
          fg.lineStyle(width,color).beginPath().moveTo(from,trackHeight(tr,from)+offset);
          for(let x=from+4;x<to;x+=4)fg.lineTo(x,trackHeight(tr,x)+offset);
          fg.lineTo(to,trackHeight(tr,to)+offset).strokePath();
        };
        path(-6,8,0x393334);
        path(-9,2,0xa7ada4);
        path(-3,2,0xc0c2b1);
        if(lantern)for(let x=Math.max(from,Math.floor((lantern.x-154)/5)*5);x<Math.min(to,lantern.x+154);x+=5){
          const toX=Math.min(to,x+5),y=trackHeight(tr,x),shine=light((x+toX)/2,y-8);
          if(shine>.045)fg.lineStyle(2,0xffcb83,shine*.78).lineBetween(x,y-9,toX,trackHeight(tr,toX)-9)
            .lineStyle(1,0xffe6a9,shine*.48).lineBetween(x,y-3,toX,trackHeight(tr,toX)-3);
        }
        for(let x=min-9;x<max+12;x+=16)if(x>=from&&x<to)
          fg.fillStyle(0x605e58).fillRect(x,trackHeight(tr,x)-6,2,2);
      }
    }
    if(tr.stop&&visible(tr.end,trackHeight(tr,tr.end))){
      const y=trackHeight(tr,tr.end),x=tr.end+(cart?23:34)*o.dir;
      if(cart)g.fillStyle(0x302a27).fillRect(x-11,y-15,22,15)
        .fillStyle(0x795948).fillRect(x-9,y-14,18,4)
        .fillStyle(0xc39561).fillRect(x-6,y-11,4,9).fillRect(x+4,y-11,4,9);
      else g.fillStyle(0x33262b).fillRect(x-17,y-14,34,14)
        .fillStyle(0x63494c).fillRect(x-15,y-13,30,4)
        .fillStyle(0x8c6b65).fillRect(x-12,y-8,24,3);
    }
    if(!cart&&tr.shelf&&visible(tr.shelf.x,tr.shelf.y)){
      const {x,y}=tr.shelf;
      g.fillStyle(0xb08a61).fillRect(x-8,y-2,16,2).fillStyle(0xc39560,.7).fillRect(x-4,y-6,3,3).fillRect(x+3,y-6,3,3);
    }
    if(o.state==='spent'){
      if(tr.tunnels||!visible(o.px,o.py))return;
      for(let i=0;i<8;i++){
        const dx=(i-3.5)*6,dy=Math.max(0,14-Math.abs(dx)*.5);
        fg.fillStyle(i%2?(cart?0x977150:0x776265):0x493438).fillRect(o.px+dx-3,o.py-dy-4,5+i%3,4);
      }
      return;
    }
    if(o.state!=='moving'||cartInsideMouth(o)||!visible(o.px,o.py))return;
    const x=o.px,y=o.py,s=o.size;
    if(cart){
      const tilt=lantern!.tilt;
      const at=(u:number,v:number)=>[x+u,y+v+u*tilt];
      const body=(c:number,pts:number[][])=>poly(fg,c,pts.map(([u,v])=>at(u*o.dir,v)));
      body(0x30282b,[[-29,-42],[28,-42],[24,-31],[18,-18],[-18,-18],[-25,-28]]);
      body(0x855b40,[[-26,-37],[25,-37],[22,-30],[17,-21],[-17,-21],[-22,-29]]);
      body(0xa67c54,[[-24,-35],[24,-35],[22,-32],[-22,-32]]);
      body(0x5b3e31,[[-22,-29],[22,-29],[20,-26],[-21,-26]]);
      // Split grain follows the planks, while the iron rims catch lantern light.
      body(0xb78a60,[[-15,-34],[-2,-34],[-5,-33],[-16,-33]]);
      body(0xc49b70,[[6,-34],[17,-34],[18,-33],[10,-33]]);
      body(0x654738,[[-16,-30],[-5,-30],[-8,-29],[-16,-29]]);
      body(0xb8845e,[[0,-26],[12,-26],[16,-25],[4,-25]]);
      body(0x634436,[[-9,-23],[5,-23],[3,-22],[-10,-22]]);
      body(0x34363a,[[-23,-38],[-16,-37],[-12,-20],[-17,-19]]);
      body(0x34363a,[[16,-37],[23,-38],[17,-19],[12,-20]]);
      body(0xaaa18c,[[-28,-41],[28,-41],[28,-39],[-28,-39]]);
      body(0x56545a,[[-28,-39],[28,-39],[28,-36],[-28,-36]]);
      body(0x3a3639,[[-20,-20],[20,-20],[20,-15],[-20,-15]]);
      body(0x756e63,[[-20,-20],[20,-20],[20,-19],[-20,-19]]);
      for(const [u,v] of [[-21,-36],[-18,-29],[-16,-23],[21,-36],[18,-29],[16,-23]]){
        const [rx,ry]=at(u*o.dir,v);
        fg.fillStyle(0x1e1e26).fillRect(rx-1,ry-1,3,3).fillStyle(0xb6a28b).fillRect(rx-1,ry-1,1,1);
      }
      if(time&&Math.abs(tilt)>.16){
        const base=trackHeight(tr,x-13*o.dir);
        for(let i=0;i<5;i++){
          const phase=(time*3.1+i*.22)%1;
          if(phase>.65)continue;
          const sx=x-o.dir*(13+phase*(18+i*2)),sy=base-8-(2+i%3)*Math.sin(phase*Math.PI)*3;
          fg.fillStyle(i%2?0xffbe70:0xda6e46,.75*(1-phase)).fillRect(sx,sy,phase<.22?3:2,1);
        }
      }
      for(const wx of [x-16,x+16]){
        const axle=trackHeight(tr,wx)-17;
        fg.fillStyle(0x242428).fillCircle(wx,axle,9).fillStyle(0x8c8275).fillCircle(wx,axle,7)
          .fillStyle(0x49474b).fillCircle(wx,axle,5);
        const a=x*.15;
        fg.lineStyle(1,0xc0ad8e).lineBetween(wx-4*Math.cos(a),axle-4*Math.sin(a),wx+4*Math.cos(a),axle+4*Math.sin(a));
        fg.fillStyle(0xd1b795).fillRect(wx-1,axle-1,2,2);
      }
      const {x:lamp,y:ly,power}=lantern!;
      // The glow belongs to the carriage, below the actors. The bright
      // glass and frame remain readable even without animated particles.
      g.fillStyle(0xf19c52,.13*power).fillEllipse(lamp+o.dir*5,ly,43,24)
        .fillStyle(0xf9b56b,.18*power).fillEllipse(lamp,ly,19,14);
      fg.fillStyle(0x453031).fillRect(lamp-4,ly-5,9,10)
        .fillStyle(0x8c644a).fillRect(lamp-3,ly-5,7,1).fillRect(lamp-3,ly+4,7,1)
        .fillStyle(0xee9c50).fillRect(lamp-2,ly-3,5,6)
        .fillStyle(0xffdb8b).fillRect(lamp-1,ly-2,3,4)
        .fillStyle(0xffedb5).fillRect(lamp,ly-1,1,2);
    }else{
      const radius=s+9,cy=y-radius;
      const spin=(x-o.x)/radius;
      const at=(a:number,l:number)=>[Math.round(x+Math.cos(a+spin)*l),Math.min(y,Math.round(cy+Math.sin(a+spin)*l))];
      const p=Array.from({length:24},(_,i)=>at(i*Math.PI/12,radius*(.97+.026*Math.sin(i*12.7))));
      g.fillStyle(0x17121c,.62).fillEllipse(x,y-1,radius*2.25,6);
      poly(fg,0x211c23,p);
      poly(fg,0x625451,p.map(([a,b])=>[x+(a-x)*.91,cy+(b-cy)*.91]));
      const faults=[[-.42,.51,14],[.83,1.04,7],[1.94,.76,12],[3.17,.82,8],[4.32,.85,15],[5.41,.63,11]];
      for(let i=0;i<faults.length;i++){
        const [a,width,r]=faults[i],q=at(a+.16,r),u=at(a,radius-4),v=at(a+width,radius-5),z=at(a+width*.91,r+3);
        const facing=(u[1]+v[1])*.5<cy;
        poly(fg,facing?(i%2?0x8e8072:0x74675f):(i%2?0x50403f:0x594a49),[q,u,v,z]);
        fg.lineStyle(1,0x372d34,.82).lineBetween(q[0],q[1],u[0],u[1]);
        fg.lineStyle(1,0xa8937f,facing?.77:.29).lineBetween(u[0],u[1],v[0],v[1]);
      }
      for(let i=0;i<26;i++){
        const [cx,py]=at(i*2.399,(radius-5)*Math.sqrt((i+.5)/26));
        const highlight=(i%5===0||py<cy-3&&i%3===0);
        fg.fillStyle(highlight?0xb19a81:0x372e36,highlight?.61:.52).fillRect(cx,py,i%4===0?3:2,i%5===0?2:1);
      }

    }
    if(time)for(let i=0;i<7;i++){
      const d=(time*41+i*7)%46;
      fg.fillStyle(cart?0xbd9b71:0xb18a71,Math.max(0,.35-d*.007))
        .fillRect(x-o.dir*(s+d),y-3-(i%3)*3,5,2);
    }
  }
}
