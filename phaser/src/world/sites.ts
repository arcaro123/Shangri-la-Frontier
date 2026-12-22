import type Phaser from 'phaser';
import type {Arena} from './arena';
import type {Region} from './region';

export interface Site{
  key:string;theme:string;x:number;y:number;delay:number;
  name:string;warning:number;active:number;open:number;
  color:[number,number,number];slow:number;reward:number;
}
type Phase='dormant'|'warning'|'active'|'open'|'rest';
type State=Site & {phase:Phase;t:number;claimed:boolean};
type Result={speed:number;message?:string;reward?:number;duration?:number};
const radius=68;
const next={warning:'active',active:'open',open:'rest',rest:'warning'} as const;

/** biome_dynamic.tick runs before player movement. Only the first activation
 * depends on proximity. The running cycles freeze during sealed fights. */
export class Sites{
  readonly states:State[];
  constructor(r:Region,private readonly fracture:number){
    this.states=(r.sites??[]).slice(0,fracture>=4?3:2).map(s=>({...s,phase:'dormant',t:0,claimed:false}));
  }

  step(a:Arena,dt:number,locked:boolean):Result{
    const p=a.p,result:Result={speed:1};
    if(locked||p.hp<=0)return result;
    for(const s of this.states){
      const dx=Math.abs(p.cx-s.x);
      const level=Math.abs(p.cy-s.y+32)<84;
      if(s.phase==='dormant'){
        if(level&&dx<270){
          s.delay-=dt;
          if(s.delay<=0){
            s.phase='warning';s.t=s.warning;
            result.message=s.name+' · està a punt de canviar';result.duration=2;
          }
        }
        continue;
      }
      s.t-=dt;
      if(s.t<=0){
        s.phase=next[s.phase];
        s.t=s.phase==='rest'?9:s[s.phase];
        if(s.phase==='active'&&this.fracture>=4)s.t*=1.25;
        if(level&&dx<250){
          if(s.phase==='open'&&!s.claimed){
            result.message=s.name+' · reserva accessible!';result.duration=2;
          }else if(s.phase==='warning'){
            result.message=s.name+' · canvi imminent';result.duration=1.8;
          }
        }
      }
      if(!level)continue;
      if(s.phase==='active'&&dx<radius&&p.roll<=0)result.speed=Math.min(result.speed,s.slow);
      else if(s.phase==='open'&&dx<40&&!s.claimed){
        s.claimed=true;result.reward=s.reward;
        result.message='Reserva del bioma descoberta! +'+s.reward+' cèl·lules';result.duration=2.5;
      }
    }
    return result;
  }

  draw(g:Phaser.GameObjects.Graphics,left:number,top:number,time:number){
    for(const s of this.states){
      const {x,y,theme,phase,t,color:[r,green,b]}=s;
      if(x<=left-100||x>=left+740||y<=top-80||y>=top+480)continue;
      const tint=(k:number)=>(Math.round(r*k)<<16)|(Math.round(green*k)<<8)|Math.round(b*k);
      const q=phase==='active'?1:phase==='warning'?Math.max(.15,1-t/s.warning):.1;
      g.lineStyle(2,tint(.48));
      for(const d of [-radius,0,radius])g.lineBetween(x+d-5,y-2,x+d+5,y-2);
      if(phase==='warning'){
        g.lineStyle(2,tint(.45+.45*Math.sin(t*9)**2)).beginPath().moveTo(x-radius,y-4)
          .lineTo(x-radius,y-11).lineTo(x+radius,y-11).lineTo(x+radius,y-4).strokePath();
      }
      if(theme==='panta'||theme==='cripta'){
        const h=Math.round(8+q*37);
        g.fillStyle(tint(.66),62/255).fillRect(x-radius,y-h,radius*2,h+4)
          .lineStyle(1,tint(.84),155/255).beginPath();
        for(let i=0;i<radius*2;i+=4){
          const yy=y-h+Math.round(2+2*Math.sin(i*.08+time*2.7));
          if(i)g.lineTo(x-radius+i,yy);else g.moveTo(x-radius,yy);
        }
        g.strokePath();
      }else if(theme==='cristall'||theme==='gel'){
        for(let j=0;j<5;j++){
          const xx=x-46+j*23,h=Math.round(5+q*(18+(j*13)%26));
          g.fillStyle(tint(.44)).beginPath().moveTo(xx-7,y).lineTo(xx-5,y-h*.35)
            .lineTo(xx+4,y-h).lineTo(xx+8,y).closePath().fillPath();
          g.lineStyle(1,tint(.9)).lineBetween(xx-5,y-h*.35,xx+4,y-h).lineBetween(xx+4,y-h,xx+2,y-2);
        }
      }else if(theme==='mines'||theme==='coves'){
        for(let j=0;j<5;j++){
          const xx=x-45+j*23,h=Math.round(5+q*(8+(j*11)%16));
          g.fillStyle(tint(.31)).beginPath().moveTo(xx-10,y).lineTo(xx-6,y-h*.7)
            .lineTo(xx+3,y-h).lineTo(xx+11,y).closePath().fillPath();
          g.lineStyle(1,tint(.61)).lineBetween(xx-6,y-h*.7,xx+3,y-h).lineBetween(xx+3,y-h,xx+11,y);
        }
        if(phase==='active')for(let j=0;j<8;j++){
          g.fillStyle(tint(.57)).fillRect(x-54+(j*37)%109,y-8-Math.floor((time*(17+j*2)+j*19)%48),2,2);
        }
      }else{
        for(let j=0;j<5;j++){
          const xx=x-44+j*22,h=Math.round(6+q*(14+j%3*8));
          g.lineStyle(2,tint(.57)).lineBetween(xx-7,y-1,xx,y-h).lineBetween(xx,y-h,xx+7,y-1);
        }
      }
      if(phase==='open'&&!s.claimed){
        g.lineStyle(2,tint(.9)).beginPath().moveTo(x,y-28).lineTo(x+11,y-15)
          .lineTo(x,y-3).lineTo(x-11,y-15).closePath().strokePath();
        g.fillStyle(tint(.6)).beginPath().moveTo(x,y-23).lineTo(x+6,y-15)
          .lineTo(x,y-8).lineTo(x-6,y-15).closePath().fillPath();
      }else{
        g.fillStyle(tint(.34)).fillRect(x-8,y-8,16,6).lineStyle(1,tint(.61)).lineBetween(x-8,y-8,x+7,y-8);
      }
      if(phase!=='rest'&&phase!=='dormant'){
        g.fillStyle(0x181a20).fillRect(x-21,y-48,42,4)
          .fillStyle(tint(.8)).fillRect(x-20,y-47,Math.max(1,Math.round(40*Math.min(1,t/s[phase]))),2);
      }
    }
  }
}
