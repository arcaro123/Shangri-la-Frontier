import type Phaser from 'phaser';
import type {SceneKind,Site} from '../world/sites';

type Graphics=Phaser.GameObjects.Graphics;
type Mood='dormant'|'warning'|'active'|'open'|'rest';
type View=Site & {phase:Mood;t:number;claimed:boolean};
type Threat=Exclude<SceneKind,'restorative'|'focus'|'supply'>;
type Support=Exclude<SceneKind,Threat>;
type Colors={ink:number;base:number;edge:number;light:number};
const themes:Record<string,Colors>={
  coves:{ink:0x18272b,base:0x3e554f,edge:0x718475,light:0xa9d88d},
  mines:{ink:0x27232a,base:0x614738,edge:0xa16d4e,light:0xffba70},
  panta:{ink:0x192820,base:0x354c33,edge:0x648561,light:0xb6db75},
  gel:{ink:0x203244,base:0x426078,edge:0x7a9eb0,light:0xc2f4ff},
  cristall:{ink:0x272139,base:0x4c3a6b,edge:0x7867a1,light:0xe4c3ff},
  tron:{ink:0x292231,base:0x4e3b53,edge:0x85637d,light:0xf2bcdf},
  fortalesa:{ink:0x2d2125,base:0x694646,edge:0xac7664,light:0xfcc382},
  cripta:{ink:0x202c36,base:0x405458,edge:0x6f918e,light:0xaaece0},
};
const dark=0x141b20,amber=0xffd17c,red=0xff7965;
const n=(x:number)=>Math.round(x);
const rect=(g:Graphics,c:number,x:number,y:number,w:number,h:number,a=1)=>g.fillStyle(c,a).fillRect(n(x),n(y),n(w),n(h));
function shape(g:Graphics,c:number,p:readonly (readonly [number,number])[],a=1){
  g.fillStyle(c,a).beginPath().moveTo(n(p[0][0]),n(p[0][1]));
  for(let i=1;i<p.length;i++)g.lineTo(n(p[i][0]),n(p[i][1]));
  g.closePath().fillPath();
}
const line=(g:Graphics,c:number,x:number,y:number,xx:number,yy:number,a=1)=>g.lineStyle(1,c,a).lineBetween(n(x),n(y),n(xx),n(yy));
function crystal(g:Graphics,x:number,y:number,w:number,h:number,c:Colors){
  shape(g,c.ink,[[x-w,y],[x-w,y-h*.51],[x-1,y-h],[x+w,y-h*.65],[x+w,y]]);
  shape(g,c.base,[[x-w+2,y-1],[x-w+2,y-h*.50],[x-1,y-h+2],[x+2,y-h*.51],[x+1,y-1]]);
  shape(g,c.edge,[[x+2,y-1],[x+2,y-h*.51],[x+w-1,y-h*.65],[x+w-1,y-1]]);
  line(g,c.light,x-w+2,y-h*.51,x-1,y-h+2,.85);
}
function stone(g:Graphics,x:number,y:number,w:number,h:number,c:Colors){
  g.fillStyle(dark,.58).fillEllipse(x,y-1,w+7,4);
  shape(g,c.ink,[[x-w/2-2,y],[x-w/2-2,y-h+2],[x-w/2+2,y-h-1],[x+w/2-3,y-h-1],[x+w/2+2,y-h+3],[x+w/2+2,y]]);
  rect(g,c.base,x-w/2,y-h+3,w,h-3);
  rect(g,c.edge,x-w/2+2,y-h,w-5,2);
  rect(g,c.ink,x-w/2+4,y-h+5,3,h-6);
  rect(g,c.edge,x+w/2-6,y-4,4,1,.65);
}
function fungus(g:Graphics,x:number,y:number,w:number,h:number,c:Colors){
  rect(g,c.ink,x-2,y-h+3,5,h-2);
  rect(g,0xb6c99c,x-1,y-h+5,2,h-5,.92);
  shape(g,c.ink,[[x-w,y-h+3],[x-w+3,y-h-2],[x-2,y-h-5],[x+3,y-h-4],[x+w,y-h+1],[x+w,y-h+4],[x-w,y-h+4]]);
  shape(g,c.edge,[[x-w+1,y-h+2],[x-w+4,y-h-2],[x-2,y-h-4],[x+3,y-h-3],[x+w-1,y-h+2]]);
  rect(g,c.light,x-4,y-h-2,3,1,.95);
  rect(g,c.light,x+2,y-h,2,2,.80);
}
function grate(g:Graphics,x:number,y:number,w:number,c:Colors){
  stone(g,x,y,w,7,c);
  rect(g,dark,x-w/2+2,y-6,w-4,4);
  for(let i=-Math.floor(w/2)+3;i<w/2-2;i+=5)rect(g,c.edge,x+i,y-7,1,5);
  for(const s of [-1,1])rect(g,c.light,x+s*(w/2-3),y-6,1,1,.85);
}
function floorSeam(g:Graphics,x:number,y:number,w:number,c:Colors,v:number){
  shape(g,c.base,[[x-w,y-1],[x-w+3,y-4],[x-w/2,y-6],[x+4,y-4],[x+w-4,y-5],[x+w,y-1]],.83);
  g.lineStyle(1,c.light,.64).beginPath().moveTo(x-w+3,y-3).lineTo(x-w/2,y-5)
    .lineTo(x+v,y-3).lineTo(x+w-4,y-4).strokePath();
}
function fracture(g:Graphics,x:number,y:number,w:number,c:Colors){
  shape(g,c.ink,[[x-w,y],[x-w+6,y-4],[x-6,y-3],[x+2,y-7],[x+w-4,y-4],[x+w,y]]);
  line(g,c.edge,x-5,y-3,x+2,y-6);line(g,c.edge,x+2,y-6,x+9,y-3);
  line(g,c.light,x+2,y-5,x+6,y-4,.75);
}
function vessel(g:Graphics,x:number,y:number,c:Colors,jar=false){
  shape(g,c.ink,[[x-7,y],[x-8,y-9],[x-4,y-14],[x-3,y-18],[x+4,y-18],[x+4,y-14],[x+8,y-9],[x+7,y]]);
  shape(g,c.base,[[x-6,y-1],[x-7,y-8],[x-3,y-13],[x+3,y-13],[x+7,y-8],[x+6,y-1]]);
  rect(g,c.edge,x-5,y-7,10,5);
  rect(g,0xc0ad85,x-4,y-19,9,3);
  rect(g,c.light,x-5,y-9,1,5,.82);
  if(jar){rect(g,0xddcba5,x-3,y-8,6,4);rect(g,c.ink,x-1,y-7,2,2);}
  else{rect(g,c.light,x-2,y-6,5,1);rect(g,c.light,x,y-8,1,5);}
}

export function paintAid(g:Graphics,s:View,kind:Support,time:number){
  const {x,y,theme,claimed}=s,c=themes[theme]??themes.coves;
  if(kind==='restorative'&&theme==='coves'){
    floorSeam(g,x,y,17,c,3);
    if(!claimed){
      fungus(g,x-10,y-2,6,10,c);fungus(g,x+9,y-2,5,9,c);fungus(g,x,y-3,10,17,c);
      const ascent=n((time*10)%10);
      rect(g,c.light,x-1,y-30-ascent,2,2,.50);
    }else{
      rect(g,c.edge,x-8,y-5,2,3,.6);rect(g,c.edge,x+4,y-6,2,4,.6);
    }
    return;
  }
  if(kind==='restorative'&&theme==='panta'){
    floorSeam(g,x,y,16,c,-2);
    shape(g,c.edge,[[x-4,y],[x-11,y-13],[x-8,y-11],[x-2,y-4],[x-1,y-10],[x+5,y-17],[x+7,y-16],[x+4,y]],.88);
    if(!claimed){g.fillStyle(c.light,.2).fillEllipse(x+2,y-19,16,14);vessel(g,x+2,y-5,c);}
    return;
  }
  stone(g,x,y,kind==='supply'?30:24,kind==='focus'?12:9,c);
  if(claimed)return;
  g.fillStyle(c.light,.10).fillEllipse(x,y-21,37,29);
  if(kind==='restorative'){ // Meltwater kept in a stoppered bottle set into frost.
    floorSeam(g,x,y,22,c,-3);vessel(g,x,y-9,c);return;
  }
  if(kind==='supply'){
    if(theme==='cripta'){vessel(g,x-3,y-9,c,true);crystal(g,x+8,y-9,4,9,c);}
    else{
      rect(g,0x382831,x-11,y-23,22,14);
      rect(g,0x815b42,x-10,y-22,20,11);
      for(const i of [-6,5])rect(g,c.edge,x+i,y-23,2,14);
      rect(g,c.light,x-2,y-17,4,4);rect(g,0x61484a,x-2,y-25,5,2);
    }
    return;
  }
  if(theme==='mines'){
    grate(g,x,y-12,20,c);
    for(let i=0;i<4;i++)rect(g,i%2?0xffab5f:0xdf6e42,x-8+i*5,y-23-i%2,3,2,.92);
    rect(g,0xffd094,x-2,y-27-n((time*9)%5),1,2,.78);
  }else if(theme==='tron'){
    shape(g,c.edge,[[x-8,y-12],[x-9,y-29],[x-4,y-32],[x+5,y-32],[x+9,y-27],[x+8,y-12]]);
    crystal(g,x,y-14,6,15,c);
    line(g,c.light,x-6,y-15,x+5,y-24,.66);
  }else{
    crystal(g,x-7,y-12,4,12,c);crystal(g,x+7,y-12,4,15,c);crystal(g,x,y-12,8,24,c);
  }
}

function tell(g:Graphics,x:number,y:number,span:number,phase:Mood,progress:number,soft=false){
  const active=phase==='active',warning=phase==='warning';
  if(!active&&!warning)return;
  const color=active?red:amber;
  // Signal exactly where the danger begins and ends. The clock now
  // illuminates grouted markers along the floor, not a floating HUD bar.
  for(const side of [-1,1]){
    const xx=x+side*span;
    if(!soft){
      line(g,color,xx,y-1,xx,y-8,.96);
      line(g,color,xx,y-1,xx-5*side,y-1,.96);
    }else{
      // Embedded broken warning stones rather than floating screen-like
      // corners. The pale edge stays visible on both moss and dark rock.
      shape(g,dark,[[xx-5,y],[xx-3,y-6],[xx+2,y-7],[xx+5,y]]);
      line(g,color,xx-3,y-5,xx+2,y-6,.89);
    }
  }
  for(let i=0;i<8;i++){
    const xx=x-span+8+i*(span*2-16)/7;
    rect(g,dark,xx-3,y-3,6,3,.94);
    rect(g,color,xx-2,y-2,4,1,active||progress*8>=i+1?.95:.35);
  }
}

function vent(g:Graphics,x:number,y:number,c:Colors,phase:Mood){
  // Riveted pressure pipe feeding a hot exhaust grate. A real pressure
  // gauge has a physical needle and stays attached to the low manifold.
  stone(g,x,y,40,6,c);
  rect(g,c.ink,x-16,y-10,32,8);
  rect(g,c.edge,x-15,y-9,30,2);
  rect(g,c.base,x-14,y-7,29,4);
  for(const dx of [-11,0,11]){
    rect(g,dark,x+dx-4,y-8,8,4);
    rect(g,phase==='active'?0xe08054:c.edge,x+dx-3,y-6,6,1,.9);
  }
  rect(g,c.ink,x+12,y-19,4,12);
  rect(g,c.edge,x+12,y-17,2,9);
  g.fillStyle(c.ink).fillCircle(x+13,y-19,6);
  g.fillStyle(0xc3aa90).fillCircle(x+13,y-19,4);
  line(g,0x563832,x+13,y-19,x+(phase==='warning'?16:phase==='active'?15:11),y-21,1);
}

function steam(g:Graphics,x:number,y:number,h:number,w:number,p:number){
  // Broken, partly translucent raster wisps with a hot throat. Rounded
  // clumps dissipate above, rather than triangular shapes that read as spikes.
  shape(g,0xa78778,[[x-3,y],[x-4,y-h*.33],[x-7+p*3,y-h*.65],[x-5,y-h+2],
    [x+w*.53,y-h],[x+w*.7,y-h*.66],[x+5,y-h*.35],[x+3,y]],.39);
  rect(g,0xf3c2a1,x-3,y-10,6,10,.63);
  rect(g,0xf0d4bd,x-4,y-h*.42,7,9,.61);
  rect(g,0xd1b7ab,x+w*.25,y-h*.76,7,8,.50);
  rect(g,0xe3c7b5,x+w*.5,y-h-5,3,3,.43);
}

function flame(g:Graphics,x:number,y:number,h:number,p:number){
  const k=n(4+p*3);
  shape(g,0xc94e38,[[x-8,y],[x-10,y-h*.26],[x-3,y-h*.61],[x-k,y-h],[x+6,y-h*.55],[x+8,y-h*.30],[x+6,y]],.90);
  shape(g,0xf58145,[[x-5,y],[x-5,y-h*.3],[x+1,y-h*.74],[x+4,y-h*.33],[x+5,y]],.96);
  shape(g,0xffd290,[[x-3,y],[x-2,y-h*.28],[x,y-h*.47],[x+3,y]],1);
}
function threatBase(g:Graphics,kind:Threat,x:number,y:number,c:Colors){
  if(kind==='bolt'){grate(g,x,y,22,c);return;}
  if(kind==='frost'||kind==='tide'){floorSeam(g,x,y,24,c,2);return;}
  if(kind==='shatter'){crystal(g,x-9,y,5,11,c);crystal(g,x+7,y,7,17,c);fracture(g,x,y,19,c);return;}
  if(kind==='spores'){floorSeam(g,x,y,17,c,-3);fungus(g,x-8,y-1,4,8,c);fungus(g,x+5,y-1,6,12,c);return;}
  fracture(g,x,y,kind==='fumes'?25:16,c);
  if(kind==='hex'){
    line(g,c.light,x-12,y-3,x-6,y-11,.85);line(g,c.light,x-6,y-11,x,y-3,.85);
    line(g,c.light,x+3,y-5,x+10,y-11,.65);line(g,c.light,x+10,y-11,x+14,y-4,.65);
  }
}
export function paintThreat(g:Graphics,s:View,kind:Threat,time:number,span:number,height:number,cue:number){
  const {x,y,phase,t}=s,c=themes[s.theme]??themes.coves;
  if(kind==='vent'){
    vent(g,x,y,c,phase);
    for(const i of [-1,0,1]){
      const p=.5+.5*Math.sin(i*1.6+time*5);
      if(phase==='active'){
        steam(g,x+i*11,y-8,height*(.58+.29*p),13,p);
        steam(g,x+i*23,y-5,height*(.25+.21*p),11,p);
      }else if(phase==='warning'){
        steam(g,x+i*11,y-9,12+9*p,8,p);
      }
    }
  }else threatBase(g,kind,x,y,c);
  if(phase==='active'&&kind!=='vent'){
    for(let j=0;j<7;j++){
      const xx=x-span+8+j*(span*2-16)/6;
      const p=.5+.5*Math.sin(j*1.49+time*5),h=n(height*(.42+.54*p));
      if(kind==='bolt'){
        const yy=y-11-(j%3)*9;
        line(g,cue,xx-8,yy,xx+9,yy,.92);
        shape(g,c.light,[[xx+5,yy-3],[xx+12,yy],[xx+5,yy+3]],.85);
        rect(g,red,xx-10,yy,2,1,.72);
      }else if(kind==='tide'||kind==='frost'){
        const yy=y-height+4+p*3;
        const tint=kind==='tide'?c.base:c.edge;
        shape(g,tint,[[xx-10,y-1],[xx-10,yy+3],[xx-3,yy],[xx+4,yy+3],[xx+10,yy+1],[xx+10,y-1]],.63);
        line(g,c.light,xx-8,yy+2,xx+8,yy+2,.87);
      }else if(kind==='shatter'){
        crystal(g,xx,y-2,4+j%3,h,c);
        rect(g,c.light,xx+4,y-h-3,2,2,.70);
      }else if(kind==='hex'){
        line(g,c.light,xx-4,y-3,xx+1,y-h,.72);
        line(g,c.edge,xx+1,y-h,xx+5,y-h+8,.90);
        rect(g,c.light,xx+1,y-h-4,2,2,.68);
      }else{
        // Coloured gas rises from a continuous fissure. Broad stacked
        // vapour silhouettes are rooted in rock, with irregular pixel
        // motes at the edges instead of evenly floating green circles.
        const lean=(j%3-1)*6;
        fracture(g,xx,y,7+j%2,c);
        shape(g,c.ink,[[xx-8,y],[xx-7,y-7],[xx+6,y-8],[xx+10,y]],.88);
        shape(g,cue,[[xx-5,y-3],[xx-7,y-h*.28],[xx-5+lean,y-h*.6],[xx+lean,y-h],
          [xx+7+lean,y-h*.68],[xx+8,y-h*.29],[xx+6,y-2]],.2);
        shape(g,c.base,[[xx-6,y-2],[xx-5,y-h*.37],[xx-3+lean,y-h*.66],
          [xx+3+lean,y-h*.81],[xx+6,y-h*.34],[xx+6,y-2]],.38);
        rect(g,cue,xx+lean-2,y-h+5,3,2,.56);
        rect(g,c.light,xx+lean+4,y-h+1,2,2,.60);
        rect(g,cue,xx-7-lean,y-h*.63,2,2,.47);
        rect(g,c.light,xx-3,y-5,5,2,.74);
      }
    }
  }
  if(phase==='warning'&&(kind==='fumes'||kind==='spores')){
    for(const i of [-1,0,1]){
      const xx=x+i*span*.55,ht=7+4*Math.sin(time*5+i);
      fracture(g,xx,y,9,c);
      shape(g,cue,[[xx-5,y-2],[xx-3,y-ht],[xx+1,y-ht-2],[xx+5,y-2]],.38);
      rect(g,c.light,xx-1,y-4,2,1,.65);
    }
  }
  tell(g,x,y,span,phase,Math.max(0,Math.min(1,1-t/Math.max(.01,s.warning))),kind==='fumes'||kind==='spores');
  if(!s.mechanic&&phase==='open'&&!s.claimed)
    for(const i of [-1,0,1])rect(g,0xffd18c,x+i*4-1,y-8-Math.abs(i)*2,2,2,.90);
}

const native:Record<string,Threat>={
  coves:'fumes',mines:'vent',panta:'spores',gel:'frost',cristall:'shatter',
  tron:'hex',fortalesa:'vent',cripta:'tide'
};
export function paintLegacySite(g:Graphics,s:View,time:number,radius:number){
  const {theme,x,y,phase,t}=s,c=themes[theme]??themes.coves;
  if(theme==='fortalesa'){
    // Reclaimed furnace: masonry coping and metal inset stay fixed while flames light up the warning.
    stone(g,x,y,40,12,c);grate(g,x,y-5,29,c);
    for(const i of [-1,0,1])rect(g,0xd66c3a,x+i*7,y-10,3,1,phase==='active'?.95:.63);
    if(phase==='active')for(let j=0;j<7;j++){
      const px=x-56+j*19,p=(1+Math.sin(j*1.8+time*5))/2;
      flame(g,px,y-3,13+p*19,p);
      rect(g,0xffce81,px+3,y-20-p*18,2,2,.65);
    }
    tell(g,x,y,radius,phase,Math.max(0,Math.min(1,1-t/Math.max(.01,s.warning))));
    return;
  }
  if(theme==='mines'){
    // Veta sepultada is a natural mineral seam, not the constructed
    // pressure valve elsewhere in the Mines. Fit it into cracked rock.
    fracture(g,x,y,29,c);
    for(const i of [-1,0,1]){
      const xx=x+i*15,p=.5+.5*Math.sin(i*1.6+time*4.5);
      shape(g,0x44332f,[[xx-7,y],[xx-5,y-7],[xx+1,y-10],[xx+6,y-6],[xx+8,y]],.93);
      rect(g,s.claimed?c.edge:0xc98650,xx-2,y-5,4,2,.86);
      if(phase==='warning'||phase==='active')steam(g,xx,y-2,phase==='warning'?11+p*6:23+p*9,13,p);
      if(phase==='open'&&!s.claimed)rect(g,0xffcb82,xx-1,y-8,3,2,.9);
    }
    tell(g,x,y,radius,phase,Math.max(0,Math.min(1,1-t/Math.max(.01,s.warning))));
    return;
  }
  const kind=native[theme]??'fumes',height=theme==='gel'?22:theme==='cripta'?25:theme==='cristall'?34:30;
  paintThreat(g,s,kind,time,radius,height,c.light);
}
