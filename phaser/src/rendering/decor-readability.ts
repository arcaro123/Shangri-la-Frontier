import {stoneMix} from './world-material';
import type {Form} from './story-scenery-art';

type Inks=readonly [number,number,number,number];
export const sceneryLuma=(c:number)=>.2126*(c>>>16&255)+.7152*(c>>>8&255)+.0722*(c&255);
const clamp=(v:number,l:number,h:number)=>Math.max(l,Math.min(h,v));
const regional:Record<string,number>={
  coves:0x9ea798,mines:0xad936d,panta:0x9ba880,gel:0xa8c7d1,
  cristall:0xb8a8ca,tron:0xbf9f91,fortalesa:0xa5a8b6,cripta:0xa6a0ad
};
const materials:Partial<Record<Form,number>>={
  bones:0xc2b39a,statue:0xa9ada1,head:0xaaa79a,pack:0xa68364,
  cart:0xa88b63,beam:0xb89c70,boat:0xa9ab80,oar:0xb5a07c,
  chain:0x9e8d92,grate:0xab8b76,gear:0xa48e7c,flag:0xb2979b,
  reeds:0x8caa71,roots:0x94a875,frost:0xaac7d3,crystal:0xb294d1,
  water:0x8aafab,vessel:0xad907a,plaque:0xae9e83,rubble:0xa2a799
};
const target=(ink:number,y:number)=>{
  const was=sceneryLuma(ink);
  const end=was<y?0xe9e5e1:0x141820;
  if(Math.abs(was-y)<1)return ink;
  return stoneMix(ink,end,clamp((y-was)/(sceneryLuma(end)-was),0,1));
};
/** Materials get different local values and hues, not a global brightness lift.
 * Test the intended composition against the actual pocket behind it. */
export function readableRelief(base:Inks,pocket:number,theme:string,kind?:Form):Inks{
  const k=kind?materials[kind]:undefined,a=k??regional[theme]??regional.coves;
  const y=sceneryLuma(pocket);
  const water=kind==='water';
  const low=water?29:47,mid=water?49:72,high=water?60:92;
  return [
    target(stoneMix(base[0],pocket,.21),clamp(y-21,13,36)),
    target(stoneMix(base[1],a,k?.31:.21),clamp(y+low,79,112)),
    target(stoneMix(base[2],a,k?.38:.27),clamp(y+mid,105,143)),
    target(stoneMix(base[3],a,k?.43:.34),clamp(y+high,123,163))
  ];
}

export function pixelSilhouette(rows:readonly string[]){
  const w=Math.max(...rows.map(r=>r.length)),h=rows.length,isOn=(x:number,y:number)=>'12345'.includes(rows[y]?.[x]??'?');
  const outline:{x:number;y:number}[]=[],rim:{x:number;y:number}[]=[];
  for(let y=-1;y<=h;y++)for(let x=-1;x<=w;x++){
    if(isOn(x,y)){
      if(!isOn(x,y-1)&&((x+3*y)%3===0))rim.push({x,y});
    }else if(isOn(x-1,y)||isOn(x+1,y)||isOn(x,y-1)||isOn(x,y+1))outline.push({x,y});
  }
  return {outline,rim};
}
