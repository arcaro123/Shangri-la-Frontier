import type {Fixture} from '../core/types';
export type AirParticle={x:number;y:number;color:number;size:number;shape:'dot'|'snow'|'ember'|'spark'};
const mod=(a:number,b:number)=>((a%b)+b)%b;
const hash=(x:number,y:number)=>(Math.imul(x,73856093)^Math.imul(y,19349663)^Math.imul(x*y,83492791))>>>0;
export function airParticles(f:Pick<Fixture,'ambient'|'camera'|'grid'|'tile'|'width'|'height'>,t:number):AirParticle[]{
  const a=f.ambient;if(!a)return [];
  const [ox,oy]=f.camera,out:AirParticle[]=[];
  const speeds:Record<string,number>={dust:6,ember:-19,spore:-8,snow:15,spark:-5,ash:9,mote:-4};
  for(let i=0;i<9;i++){
    const seed=hash(i+13,a.theme.length*41+i);
    const x=Math.round(mod(seed%1103+Math.sin(t*.51+i)*12+t*(a.kind==='snow'?4:2)-ox*.88,f.width));
    const y=Math.round(mod(seed%617+t*(speeds[a.kind]??0)+Math.sin(t*.76+i)*6-oy*.83,f.height));
    if(f.grid[Math.floor(y/f.tile)]?.[Math.floor(x/f.tile)]!=='.')continue;
    const flicker=.54+.29*Math.sin(t*2.5+i*1.7);
    const [r,g,b]=a.color.map(c=>Math.round(c*flicker));
    out.push({x,y,color:(r<<16)|(g<<8)|b,size:i%3===0?2:1,shape:a.kind==='snow'?'snow':a.kind==='ember'?'ember':a.kind==='spark'&&i%4===0?'spark':'dot'});
  }
  return out;
}
