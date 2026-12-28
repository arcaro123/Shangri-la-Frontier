import {terrainColors} from './terrain-colors';
import {stoneMix} from './world-material';

/** These two originals used the same miniature market awning. They are
 * wall relics, not the playable trading encounter or a sanctuary service. */
export function supplyRecess(theme:string,frame:string){
  return theme==='mines'&&frame==='relic-0'||theme==='tron'&&frame==='relic-2';
}

export function paintSupplyRecess(data:Uint8ClampedArray,w:number,h:number,theme:string){
  const p=terrainColors(theme),mine=theme==='mines';
  const shadow=stoneMix(p.shade,0x151218,.49),face=stoneMix(p.wall,mine?0x624936:0x5c423d,.38);
  const wood=stoneMix(face,mine?0x896a45:0x71614e,.34),light=stoneMix(p.edge,0xc0a074,.31);
  const metal=stoneMix(light,p.shade,.24),ochre=stoneMix(wood,0xac824c,.26);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const i=(y*w+x)*4,u=Math.floor(x*100/w),v=Math.floor(y*130/h);
    // Keep the pointed shape but discard all baked foreground objects,
    // including the pouch that protruded into the rock at the foot.
    const inset=Math.max(2,Math.round((46-v)*.99));
    if(v<3||v>127||u<inset||u>99-inset){
      data.fill(0,i,i+4);continue;
    }
    const noise=(Math.imul(x+41,73856093)^Math.imul(y+27,19349663))>>>0;
    let c=stoneMix(shadow,face,.31+(v/130)*.19);
    const rect=(l:number,t:number,wide:number,high:number,col:number)=>{
      if(u>=l&&u<l+wide&&v>=t&&v<t+high)c=col;
    };
    if(mine){
      if(u%11===0)c=shadow;
      else if(u%11===1)c=stoneMix(shadow,wood,.56);
      if(v%8===noise%6)c=stoneMix(c,light,.12);
    }else{
      if(v%10===0||((u+Math.floor(v/10)%2*8)%17===0))c=shadow;
      else if(v%10===1)c=stoneMix(shadow,light,.35);
    }
    // A crossbeam and two shelves disappear into the inner jambs.
    for(const by of [49,81,111]){
      rect(10,by+2,80,5,shadow);rect(12,by,76,4,wood);rect(13,by,74,1,metal);
    }
    for(const bx of [10,85]){
      rect(bx-1,46,7,72,shadow);rect(bx,46,5,70,wood);rect(bx+1,47,1,68,metal);
    }
    // Storage goods have caps, dark backs, and footing on the shelves.
    for(const [bx,by,bw,bh] of [[21,66,21,15],[50,70,12,11],[66,67,13,14],[30,96,23,15],[57,100,18,11]]){
      rect(bx-1,by-1,bw+2,bh+1,shadow);rect(bx,by,bw,bh,ochre);
      rect(bx+1,by+2,bw-2,1,metal);rect(bx+bw-4,by+3,1,bh-4,shadow);
      rect(bx+2,by+bh-4,bw-4,1,stoneMix(ochre,light,.25));
    }
    rect(47,25,2,12,wood);rect(44,37,8,7,shadow);rect(46,39,4,4,ochre);rect(47,39,2,2,metal);
    rect(6,119,88,5,face);rect(10,119,80,1,metal);
    c=stoneMix(c,noise%3===0?light:shadow,noise%7===0?.12:.04);
    data[i]=(c>>>16)&255;data[i+1]=(c>>>8)&255;data[i+2]=c&255;data[i+3]=255;
  }
}
