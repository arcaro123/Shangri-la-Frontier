import type Phaser from 'phaser';
import {pendulumPosition,trackHeight,type BiomeHazards,type BiomeHazard} from '../world/biome-hazards';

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
  private readonly cart:Phaser.GameObjects.Image|undefined;
  constructor(scene:Phaser.Scene,theme:string){
    this.ground=scene.add.graphics().setDepth(-.7);
    this.fronts=scene.add.graphics().setDepth(1.05);
    const atlas='land-'+theme;
    if(theme==='mines'&&scene.textures.exists(atlas)&&scene.textures.get(atlas).has('prop-cart'))
      this.cart=scene.add.image(0,0,atlas,'prop-cart').setOrigin(.5,1).setDepth(1.1).setVisible(false);
  }
  draw(h:BiomeHazards,l:number,t:number,quiet:boolean){
    const g=this.ground.clear(),fg=this.fronts.clear(),time=quiet?0:h.clock;
    this.cart?.setVisible(false);
    for(const o of h.items){
      const visible=(x:number,y:number,f=100)=>x>=l-f&&x<=l+640+f&&y>=t-340&&y<=t+445;
      if(o.track){
        if(Math.max(o.x,o.track.end)<l-100||Math.min(o.x,o.track.end)>l+740||
          Math.max(o.y,trackHeight(o.track,o.track.end))<t-180||o.y>t+445)continue;
        this.track(g,fg,o,time,visible);continue;
      }
      if(!visible(o.x,o.y))continue;
      const {x,y,roof,size,state,span}=o;
      if(o.kind==='acid'){
        const sides=span/2;
        poly(g,0x2a4926,[[x-sides-3,y-3],[x-sides+5,y-10],[x-sides+12,y-11],[x+sides-12,y-11],[x+sides-2,y-6],[x+sides+3,y-2],[x+sides-8,y+1],[x-sides+6,y+1]]);
        poly(g,0x547828,[[x-sides,y-4],[x-sides+11,y-8],[x+sides-12,y-8],[x+sides,y-4],[x+sides-8,y-1],[x-sides+6,y-1]]);
        for(let i=0;i<6;i++){
          const ox=x-sides+8+i*(span-16)/5;
          g.fillStyle(i%2?0xa2bf4b:0x789541,.68).fillRect(ox,y-6+Math.round(Math.sin(time*4+i)*1.5),4+i%3,1);
          if(!quiet&&Math.sin(time*2.7+i*2+x)>.55)rim(g,ox,y-9-Math.sin(time*2.7+i*2+x)*6,2,0xaec657,.63);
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
        const [px,py]=pendulumPosition(o,time);
        g.fillStyle(0x352c2c).fillRect(x-12,roof-3,24,9).fillStyle(0xad8065).fillRect(x-8,roof+1,16,2);
        for(let i=4;i<py-roof;i+=7){
          const q=i/(py-roof),cx=x+(px-x)*q;
          g.lineStyle(2,0x543d35).strokeEllipse(cx,roof+i,5,8).lineStyle(1,0x9a7460).lineBetween(cx-1,roof+i-2,cx-1,roof+i+1);
        }
        poly(fg,0x513b36,[[px-17,py-6],[px+13,py-9],[px+17,py+4],[px+5,py+13],[px-10,py+10]]);
        poly(fg,0x9e7856,[[px-15,py-5],[px+12,py-7],[px+15,py-2],[px-14,py+2]]);
      }
    }
  }
  private track(g:G,fg:G,o:BiomeHazard,time:number,visible:(x:number,y:number,f?:number)=>boolean){
    const tr=o.track!,cart=o.kind==='cart';
    if(visible(o.x,o.y)){
      masonry(g,o.x,o.y,cart?28:37,cart?59:74,cart?0x4c4941:0x61434a);
      const c=o.state==='warning'?0xffd494:0xa27b56;
      g.fillStyle(0x453531).fillRect(o.x-o.dir*18,o.y-43,6,12).fillStyle(c).fillRect(o.x-o.dir*17,o.y-41,4,5);
      if(o.state==='warning')g.fillStyle(0xec8b45,.21).fillCircle(o.x-o.dir*17,o.y-39,14);
    }
    const min=Math.min(tr.start,tr.end),max=Math.max(tr.start,tr.end);
    if(cart)for(let x=min;x<=max;x+=16){
      const y=trackHeight(tr,x);
      if(!visible(x,y,24))continue;
      g.fillStyle(0x43332a).fillRect(x-2,y-4,9,5).fillStyle(0x8c7965).fillRect(x,y-6,16,2);
      g.fillStyle(0xad9780,.72).fillRect(x+4,y-4,2,2);
    }
    if(!cart&&tr.shelf&&visible(tr.shelf.x,tr.shelf.y)){
      const {x,y}=tr.shelf;
      g.fillStyle(0xb08a61).fillRect(x-8,y-2,16,2).fillStyle(0xc39560,.7).fillRect(x-4,y-6,3,3).fillRect(x+3,y-6,3,3);
    }
    if(o.state==='spent'){
      if(!visible(o.px,o.py))return;
      for(let i=0;i<8;i++){
        const dx=(i-3.5)*6,dy=Math.max(0,14-Math.abs(dx)*.5);
        fg.fillStyle(i%2?(cart?0x977150:0x776265):0x493438).fillRect(o.px+dx-3,o.py-dy-4,5+i%3,4);
      }
      return;
    }
    if(o.state!=='moving'||!visible(o.px,o.py))return;
    const x=o.px,y=o.py,s=o.size;
    if(cart){
      if(this.cart&&!this.cart.visible)this.cart.setPosition(x,y).setFlipX(o.dir<0).setDisplaySize(51,42).setVisible(true);
      else{
        poly(fg,0x593e32,[[x-26,y-40],[x+24,y-40],[x+17,y-14],[x-20,y-14]]);
        fg.fillStyle(0xa08263).fillRect(x-26,y-40,50,5).fillStyle(0x292628).fillCircle(x-13,y-8,8).fillCircle(x+13,y-8,8);
      }
      fg.fillStyle(0xffc971).fillRect(x+22*o.dir-2,y-28,4,6);
    }else{
      const k=Math.round(x/7),cy=y-s;
      const spin=k*.135;
      const at=(a:number,l:number)=>[Math.round(x+Math.cos(a+spin)*l),Math.min(y,Math.round(cy+Math.sin(a+spin)*l))];
      const p=Array.from({length:14},(_,i)=>at(i*Math.PI/7,s*(.92+.08*Math.sin(i*12.7))));
      g.fillStyle(0x17121c,.62).fillEllipse(x,y-1,s*2.35,6);
      poly(fg,0x211c23,p);
      poly(fg,0x625451,p.map(([a,b])=>[x+(a-x)*.91,cy+(b-cy)*.91]));
      const faults=[[-.42,.51,14],[.83,1.04,7],[1.94,.76,12],[3.17,.82,8],[4.32,.85,15],[5.41,.63,11]];
      for(let i=0;i<faults.length;i++){
        const [a,width,r]=faults[i],q=at(a+.16,r),u=at(a,s-4),v=at(a+width,s-5),z=at(a+width*.91,r+3);
        const facing=(u[1]+v[1])*.5<cy;
        poly(fg,facing?(i%2?0x8e8072:0x74675f):(i%2?0x50403f:0x594a49),[q,u,v,z]);
        fg.lineStyle(1,0x372d34,.82).lineBetween(q[0],q[1],u[0],u[1]);
        fg.lineStyle(1,0xa8937f,facing?.77:.29).lineBetween(u[0],u[1],v[0],v[1]);
      }
      for(let i=0;i<26;i++){
        const [cx,py]=at(i*2.399,(s-5)*Math.sqrt((i+.5)/26));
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
