import type Phaser from 'phaser';
import type {Expedition} from '../world/expedition';
import {enhancedSecret} from '../world/secret-room';
import {prefs} from '../ui/preferences';
import {fieldLight} from './field-lighting';
import {finishOf} from '../weapons/gear';
import {ink,brass,stoneMix} from './world-material';
import {clueStonework,secretDressing,secretFooting,visibleStone,type Footing} from './secret-stonework';
import {dressSecretFloor,revealedSecretThreshold,secretMaterials} from './secret-room-art';
import type {Region} from '../world/region';

type Art=Phaser.GameObjects.Graphics;
const path=(g:Art,x:number,y:number,pts:readonly number[])=>{
  for(let i=2;i<pts.length;i+=2)g.lineBetween(x+pts[i-2],y+pts[i-1],x+pts[i],y+pts[i+1]);
};
const symbols=[
  [[-8,6,-6,-3,2,-7,8,-2,7,6,-8,6],[-7,6,-9,-1,-4,1,1,-9,4,-3,8,-4,9,3,5,7,-7,6],[-5,7,0,8,7,3,8,-4,3,-7,-3,-4,-5,7]],
  [[-8,4,0,-8,8,4,-8,4,-5,8,5,8,8,4],[-9,-5,9,-5,5,0,2,2,2,7,7,7,-7,7,-2,7,-2,1,-9,-5],[]],
  [[0,-8,0,5,-5,9,0,5,5,9,0,5,-7,-1,0,2,7,-2],[],[0,-8,6,0,8,5,4,8,-4,8,-8,5,-6,0,0,-8]],
  [[],[0,-9,0,9,0,0,-8,-5,8,5,0,0,8,-5,-8,5],[-5,-8,-8,-3,-7,3,-2,8,6,7,8,4,1,4,-3,0,-5,-8]],
  [[-8,3,-4,-2,0,3,4,-2,8,3],[-8,4,-5,-3,-2,4,1,-3,4,4,7,-3,9,4],[-8,6,-5,-6,-2,6,1,-6,4,6,7,-6,9,6]],
  [[-8,5,-8,-5,-4,0,0,-7,4,0,8,-5,8,5,-8,5],[-6,8,-6,-4,0,-8,6,-4,6,8,-6,8],[]],
  [[-7,-6,7,-6,7,3,0,8,-7,3,-7,-6],[5,-7,8,-4,6,0,2,0,-6,8,-9,5,0,-4,1,-8,5,-7],[-8,8,-1,1,-5,-3,1,1,8,-7,7,-2,-2,5,-5,2,-2,5,-6,9]],
  [[-9,3,-6,0,-3,1,0,4,3,3,6,0,9,1],[-8,5,-5,0,-4,-6,0,-8,4,-6,5,0,8,5,-8,5,0,5,0,8],[-8,7,-8,-5,-4,-6,0,-4,4,-6,8,-5,8,7,4,6,0,8,-4,6,-8,7,0,8,0,-4]],
] as const;
/** Narrow contact shoe, broad shoulders: even the larger reliefs only
 * stand where the original terrain can bear the whole shoe. */
function plinth(g:Art,foot:Footing,tone:number,edge:number,height=18){
  const {x,y,half}=foot;
  g.fillStyle(ink,.98).fillRect(x-half,y-5,half*2,5)
    .fillStyle(stoneMix(tone,edge,.24),1).fillRect(x-half+1,y-4,half*2-2,4)
    .fillStyle(tone,.96).fillRect(x-half+3,y-height,half*2-6,height-4)
    .fillStyle(stoneMix(tone,edge,.60),.90).fillRect(x-half+3,y-height,half*2-6,2)
    .fillStyle(edge,.80).fillRect(x-half+1,y-6,half*2-2,2);
}
function facade(g:Art,r:Region,x:number,y:number,stone:number,c:number){
  const frame=clueStonework(r,x,y);
  const shaded=stoneMix(stone,ink,.48),edge=stoneMix(stone,brass,.50);
  const rect=(color:number,alpha:number,x:number,y:number,w:number,h:number)=>{
    g.fillStyle(color,alpha);
    for(const a of visibleStone(r,x,y,w,h))g.fillRect(a.x,a.y,a.w,a.h);
  };
  if(!frame){
    const foot=secretFooting(r,x,y);
    if(!foot)return;
    // In a low or broken section use a carved altar rather than suspending
    // the seal panel where a full arch cannot be supported.
    rect(shaded,.92,x-26,y-73,52,21);
    rect(edge,.87,x-24,y-73,48,2);
    rect(stone,1,x-10,y-52,20,34);
    rect(edge,.66,x-8,y-51,3,33);
    return;
  }
  const {left,right,top,sill}=frame;
  const arch=[
    [19,8],[28,17],[34,23],[38,27],[45,31],
  ] as const;
  const rise=(sill-top)/arch.length;
  // A stepped vault instead of one flat translucent block. The sunken
  // center has a brass inlay and dark stone reveals; no highlight blooms.
  for(const [i,[outer,inner]] of arch.entries()){
    const yy=Math.round(top+i*rise),h=Math.round(top+(i+1)*rise)-yy;
    rect(shaded,.92,x-outer-2,yy,2*outer+4,h);
    rect(ink,.82,x-inner+4,yy+1,2*inner-8,h);
    for(const d of [-1,1]){
      const flank=d<0?x-outer:x+inner;
      const w=outer-inner;
      rect(stone,1,flank,yy,w,h-1);
      rect(edge,.76,flank+1,yy,w-2,1);
    }
  }
  rect(ink,.79,x-30,sill,60,Math.max(3,Math.min(left.y,right.y)-sill-4));
  for(const foot of [left,right]){
    const {x:cx,y:base,half}=foot;
    for(let cy=base-4;cy>sill;cy-=10){
      const ceil=Math.max(sill,cy-9),joint=Math.floor(cy/10)%2?1:0;
      rect(shaded,.98,cx-half,ceil,2*half,cy-ceil);
      rect(stone,1,cx-half+1+joint,ceil+1,2*half-3,cy-ceil-1);
      rect(edge,.72,cx-half+2+joint,ceil+1,2*half-6,1);
    }
    rect(edge,.84,cx-7,sill,14,2);
    rect(c,.50,cx-6,sill+3,12,1);
    plinth(g,foot,stone,edge,10);
  }
  const cap=top+10;
  rect(edge,1,x-5,top,10,12);
  rect(shaded,1,x-4,top+2,8,8);
  g.fillStyle(c,.8).fillTriangle(x,cap-8,x-3,cap-3,x+3,cap-3)
    .fillTriangle(x,cap,x-3,cap-3,x+3,cap-3);
}
export class SecretView{
  private readonly art:Art;
  private readonly light:Phaser.GameObjects.Image;
  private readonly offers:Phaser.GameObjects.Image[]=[];
  private readonly names:Phaser.GameObjects.Text[]=[];
  private readonly dressing=new WeakMap<Region,Footing[][]>();
  private readonly hint:Phaser.GameObjects.Text;
  constructor(private readonly scene:Phaser.Scene){
    this.art=scene.add.graphics().setDepth(.72);
    this.light=fieldLight(scene,.70).setVisible(false);
    this.hint=scene.add.text(0,0,'Atura’t per triar', {fontSize:'10px',fontFamily:'monospace',
      color:'#f8eaca',backgroundColor:'#171921',padding:{x:4,y:2}}).setDepth(8).setOrigin(.5,1).setVisible(false);
  }
  draw(run:Expedition,left:number,top:number,time:number){
    const g=this.art.clear(),r=run.r,p=run.arena.p;
    this.light.setVisible(false);
    this.hint.setVisible(false);
    for(const item of [...this.offers,...this.names])item.setVisible(false);
    if(!enhancedSecret(r))return;
    const {mark:c,stone,edge:materialEdge}=secretMaterials[r.id],onscreen=(x:number,y:number)=>x>=left-90&&x<=left+730&&y>=top-45&&y<=top+440;
    const age=run.secretPulse?(run.arena.ticks-run.secretPulse.tick)/60:10;
    const pulse=prefs.reduceMotion?1:.66+.24*Math.sin(time*3.1);
    // Before discovery, only a shallow split becomes legible near the
    // real opening. Found entrances carry the same stone as their chamber.
    const dress=this.dressing.get(r)??r.secrets.map((_,i)=>secretDressing(r,i));
    this.dressing.set(r,dress);
    for(const [i,s] of r.secrets.entries()){
      const x=s.mouth[0]*32+16,y=s.mouth[1]*32,found=run.transit.found.has(i);
      if(found)for(const f of dress[i]){
        if(onscreen(f.x,f.y)&&!run.secretPads.some(o=>Math.abs(o.x-f.x)<36&&Math.abs(o.y-f.y)<40))
          dressSecretFloor(g,f,r.id);
      }
      if(!onscreen(x,y))continue;
      if(found){
        const f=secretFooting(r,x,y,15,0);
        if(f)revealedSecretThreshold(g,f,r.id);
        if(age<1.6&&run.secretPulse?.kind==='found'&&!prefs.reduceMotion)for(let j=0;j<7;j++){
          const dx=Math.cos(j*2.4)*age*47,dy=-age*(12+j*4);
          g.fillStyle(c,.8*(1-age/1.6)).fillRect(x+dx,y-14+dy,2,2);
        }
      }else if(Math.abs(p.cx-x)<166&&Math.abs(p.cy-(y-24))<76&&run.arena.tiles.clear(p.cx,p.cy,x,y-28)){
        g.lineStyle(2,ink,.88);
        path(g,x,y,[-10,-38,-5,-32,-7,-27,1,-21,-1,-13,6,-8]);
        g.lineStyle(1,materialEdge,.85);
        path(g,x+1,y,[-10,-38,-5,-32,-7,-27,1,-21,-1,-13,6,-8]);
        path(g,x,y,[-7,-27,-14,-25,-17,-18]);
        g.fillStyle(c,.55*pulse).fillRect(x-9,y-38,2,2).fillRect(x+5,y-10,2,2);
      }
    }
    if(!run.transit.found.size)return;
    for(const o of r.objects){
      if(o.kind!=='lore'||!o.id||!onscreen(o.x,o.y))continue;
      const {x,y}=o,dark=ink,close=Math.abs(p.cx-x)<=38&&Math.abs(p.cy-y+24)<=48&&
        run.arena.tiles.clear(p.cx,p.cy,x,y-24);
      if(o.id.startsWith('stone')){
        const j=Number(o.id.slice(5)),lit=run.solved?run.r.mystery!.answer.includes(j):run.steps.includes(j);
        const foot=secretFooting(r,x,y);
        if(!foot)continue;
        // A cut standing stone with a shaded bevel. The rune is a shallow
        // engraving, not a luminous drawing inside a floating marker.
        const base=foot.y,cap=base-34,hi=stoneMix(stone,materialEdge,.70),edge=stoneMix(stone,ink,.5);
        plinth(g,foot,stone,hi,7);
        g.fillStyle(edge).fillPoints([{x:x-10,y:base-6},{x:x-12,y:cap+5},{x:x-7,y:cap},
          {x:x+7,y:cap},{x:x+11,y:cap+4},{x:x+10,y:base-6}],true)
          .fillStyle(stone).fillRect(x-9,cap+6,17,base-cap-13)
          .fillStyle(hi).fillRect(x-7,cap+3,14,2).fillRect(x-9,cap+7,2,base-cap-12)
          .fillStyle(ink,.55).fillRect(x+6,cap+9,2,base-cap-17);
        if(close)g.fillStyle(c,.72).fillRect(x-9,cap+3,18,1);
        const glyph=symbols[r.id][j],gy=cap+17;
        const carve=(dy:number)=>glyph.length?path(g,x,gy+dy,glyph):
          g.strokeCircle(x,gy+dy,5).lineBetween(x-7,gy+dy,x-9,gy+dy).lineBetween(x+7,gy+dy,x+9,gy+dy);
        g.lineStyle(2.4,ink,.95);carve(-1);
        g.lineStyle(1.05,lit?0xffe6a3:hi,lit?.98:.89);carve(0);
        // Copper lug holds the seal closed until its stone engages.
        g.fillStyle(ink).fillRect(x-4,base-9,8,3)
          .fillStyle(lit?0xe9a64d:stoneMix(stone,brass,.32)).fillRect(x-3,base-9,6,1);
        continue;
      }
      if(o.id==='clue'){
        facade(g,r,x,y,stone,c);
        const foot=secretFooting(r,x,y);
        if(foot)plinth(g,foot,stone,brass,24);
        if(!foot)continue;
        const yy=foot.y,edge=stoneMix(stone,brass,.53);
        // Tilted stone reading desk with an incised slab rather than an
        // illustrated HUD book. Scratches are part of the stone material.
        g.fillStyle(dark).fillPoints([{x:x-17,y:yy-22},{x:x-12,y:yy-36},{x:x+12,y:yy-36},{x:x+17,y:yy-22}],true)
          .fillStyle(stoneMix(stone,brass,.22)).fillPoints([{x:x-14,y:yy-24},{x:x-10,y:yy-34},
            {x:x+10,y:yy-34},{x:x+14,y:yy-24}],true)
          .fillStyle(close?c:materialEdge).fillRect(x-13,yy-25,26,close?2:1);
        for(let i=0;i<3;i++){
          const z=yy-32+i*3;
          g.fillStyle(ink,.78).fillRect(x-7,z,5-i%2,1).fillRect(x+2,z,4+i%2,1);
        }
        const n=r.mystery!.rule==='switch'?3:r.mystery!.answer.length;
        const wrong=age<.8&&run.secretPulse?.kind==='wrong';
        // Physical catch plate, anchored on the real center footing and
        // clipped to the air if the vault's ceiling is irregular.
        const bearing=secretFooting(r,x,y,18);
        const z=yy-47;
        if(bearing&&z-6>=bearing.roof){
          const half=n*6+4;
          g.fillStyle(ink).fillRect(x-4,z+4,8,7).fillStyle(edge,.82).fillRect(x-3,z+5,2,6);
          for(const a of visibleStone(r,x-half,z-6,half*2,12)){
            g.fillStyle(ink,.98).fillRect(a.x,a.y,a.w,a.h);
          }
          g.fillStyle(edge).fillRect(x-half+1,z-5,half*2-2,2);
          for(let i=0;i<n;i++){
            const k=x+(i-(n-1)/2)*12;
            const filled=r.mystery!.rule==='switch'?(run.solved?r.mystery!.answer:run.steps).includes(i):run.solved||i<run.steps.length;
            g.fillStyle(stoneMix(stone,brass,.48)).fillRect(k-4,z-3,8,7)
              .fillStyle(ink).fillRect(k-3,z-2,6,5)
              .fillStyle(wrong?0xb65a49:filled?0xe8b765:stoneMix(stone,brass,.23)).fillRect(k-2,z-(filled?2:0),4,filled?5:3);
            if(filled)g.fillStyle(0xffdf9a).fillRect(k-2,z-2,4,1);
          }
        }
        if(!this.light.visible)this.light.setTint(c).setAlpha(.13).setDisplaySize(116,116).setPosition(x,y-54).setVisible(true);
      }
      if(o.id==='return'&&run.solved){
        const foot=secretFooting(r,x,y,10);
        if(foot){
          const yy=foot.y,edge=stoneMix(stone,brass,.55);
          plinth(g,foot,stone,edge,8);
          g.fillStyle(ink).fillRect(x-8,yy-21,16,15)
            .fillStyle(stoneMix(stone,brass,.26)).fillRect(x-7,yy-20,14,12)
            .fillStyle(edge).fillRect(x-7,yy-20,14,1);
          g.lineStyle(1.3,ink,.96);path(g,x,yy,[-4,-13,4,-13,4,-16]);
          g.lineStyle(1.1,edge);path(g,x,yy,[-2,-16,-5,-13,-2,-10]);
        }
      }
      if(o.id==='vault'){
        const glow=run.solved&&!run.secretReward&&!run.secretOffering;
        const foot=secretFooting(r,x,o.y);
        if(!foot)continue;
        const y=foot.y;
        plinth(g,foot,stone,materialEdge,19);
        g.fillStyle(dark,.98).fillRoundedRect(x-21,y-20,42,8,3).fillRoundedRect(x-13,y-42,26,28,4)
          .fillStyle(stone,.90).fillRoundedRect(x-11,y-41,22,25,4)
          .lineStyle(1.5,c,glow?1:.48).strokeRoundedRect(x-21,y-20,42,8,3)
          .strokeRoundedRect(x-12,y-42,24,26,4)
          .fillStyle(dark,.94).fillCircle(x,y-31,8);
        g.fillStyle(c,glow?.83*pulse:.36).fillTriangle(x,y-40,x-7,y-31,x+7,y-31)
          .fillTriangle(x,y-22,x-7,y-31,x+7,y-31);
        if(run.secretReward)g.lineStyle(1.6,c,.68).lineBetween(x-5,y-33,x-1,y-29).lineBetween(x-1,y-29,x+6,y-38);
        if(glow)this.light.setTint(c).setAlpha(.17).setDisplaySize(100,100).setPosition(x,y-37).setVisible(true);
      }
    }
    const closest=run.secretOffering?run.secretPads.reduce((best,pad,i)=>
      Math.abs(p.cx-pad.x)<(best<0?58:Math.abs(p.cx-run.secretPads[best].x))&&
      Math.abs(p.y+p.h-pad.y)<28&&run.arena.tiles.clear(p.cx,p.cy,pad.x,pad.y-17)?i:best,-1):-1;
    if(run.secretOffering)run.secretPads.forEach(({x,y,gear},i)=>{
      if(!onscreen(x,y))return;
      const style=finishOf(gear),color=style.color,active=run.secretPad===i;
      const foot=secretFooting(r,x,y);
      if(!foot)return;
      const yy=foot.y,h=yy-30;
      const key=this.scene.textures.exists('held_'+gear.id)?'held_'+gear.id:'weapon_'+gear.id;
      const bracket=stoneMix(stone,brass,.58);
      // The weapon sits inside a shallow stone cradle. No square frame,
      // suspended glyph, or orbit: the metal progress channel is in the base.
      plinth(g,foot,stone,bracket,17);
      g.fillStyle(ink).fillRect(x-14,yy-18,28,5)
        .fillStyle(stoneMix(stone,brass,.38)).fillRect(x-13,yy-19,26,2)
        .fillStyle(stoneMix(stone,ink,.38)).fillRect(x-9,yy-14,18,8)
        .fillStyle(bracket,.88).fillRect(x-9,yy-10,18,1)
        .fillStyle(ink).fillRect(x-9,yy-8,18,3);
      if(active)g.fillStyle(color).fillRect(x-8,yy-8,Math.max(1,Math.floor(16*run.secretMeter)),2);
      if(closest===i){
        g.fillStyle(color,.84).fillRect(x-13,yy-19,26,1);
        this.hint.setText(run.secretPads.length>1?'Atura’t per triar':'Atura’t per agafar-la')
          .setPosition(x,yy-76).setVisible(!active);
      }
      const image=this.offers[i]??=this.scene.add.image(x,h,key).setDepth(.73);
      if(image.texture.key!==key)image.setTexture(key);
      image.setPosition(x,h).setDisplaySize(44,44).setAngle(-12).clearTint().setVisible(true);
      const name=this.names[i]??=this.scene.add.text(x,yy-60,'',{
        fontSize:'9px',fontFamily:'monospace',color:'#f8eaca',backgroundColor:'#171921',
        padding:{x:3,y:2},wordWrap:{width:94,useAdvancedWrap:true},align:'center',
      }).setDepth(.74).setOrigin(.5,1);
      name.setText(run.f.weapons[gear.id]?.name??gear.id).setPosition(x,yy-50).setVisible(true);
    });
  }
}
