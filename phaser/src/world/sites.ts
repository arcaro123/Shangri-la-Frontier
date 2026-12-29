import type Phaser from 'phaser';
import type {Arena} from './arena';
import type {Region} from './region';

export type SceneKind='fumes'|'vent'|'spores'|'frost'|'shatter'|'hex'|'bolt'|'tide'|'restorative'|'focus'|'supply';
export interface Site{
  mechanic?:SceneKind;
  key:string;theme:string;x:number;y:number;delay:number;
  name:string;warning:number;active:number;open:number;
  color:[number,number,number];slow:number;reward:number;
}
type Phase='dormant'|'warning'|'active'|'open'|'rest';
type State=Site & {phase:Phase;t:number;claimed:boolean;hit:boolean};
type Result={speed:number;message?:string;reward?:number;duration?:number};
const radius=68;
const sceneInfo={
  fumes:[57,44,.68,0xacc367],vent:[42,96,.86,0xe9a565],spores:[69,54,.59,0xb8a76a],
  frost:[69,19,.49,0x99deff],shatter:[47,92,.94,0xcca6f3],hex:[56,59,.85,0xd37fbb],
  bolt:[70,43,.83,0xea956d],tide:[71,26,.59,0x85ced8]
} as const;
const risky=(kind:SceneKind):kind is keyof typeof sceneInfo=>Object.hasOwn(sceneInfo,kind);

const next={warning:'active',active:'open',open:'rest',rest:'warning'} as const;

/** biome_dynamic.tick runs before player movement. Only the first activation
 * depends on proximity. The running cycles freeze during sealed fights. */
export class Sites{
  readonly states:State[];
  constructor(r:Region,private readonly fracture:number){
    const all=r.sites??[];
    // Keep indexes of existing snapshots (new sites were appended).
    this.states=(all.some(s=>s.mechanic)?all:all.slice(0,fracture>=4?3:2)).map(s=>({...s,phase:'dormant',t:0,claimed:false,hit:false}));
  }

  step(a:Arena,dt:number,locked:boolean):Result{
    const p=a.p,result:Result={speed:1};
    if(locked||p.hp<=0)return result;
    for(const s of this.states){
      if(s.mechanic){this.scene(s,s.mechanic,a,dt,result);continue}
      const dx=Math.abs(p.cx-s.x);
      const level=Math.abs(p.cy-s.y+32)<84;
      if(s.phase==='dormant'){
        if(level&&dx<270){
          s.delay-=dt;
          if(s.delay<=0){
            s.phase='warning';s.t=s.warning;
          }
        }
        continue;
      }
      s.t-=dt;
      if(s.t<=0){
        s.phase=next[s.phase];
        s.t=s.phase==='rest'?9:s[s.phase];
        if(s.phase==='active'&&this.fracture>=4)s.t*=1.25;
      }
      if(!level)continue;
      if(s.phase==='active'&&dx<radius&&p.roll<=0)result.speed=Math.min(result.speed,s.slow);
      else if(s.phase==='open'&&dx<40&&!s.claimed){
        s.claimed=true;result.reward=s.reward;
      }
    }
    return result;
  }

  private scene(s:State,kind:SceneKind,a:Arena,dt:number,result:Result){
    const p=a.p,dx=Math.abs(p.cx-s.x),feet=p.y+p.h,dy=s.y-feet;
    if(dx>290||Math.abs(dy)>130)return;
    const visible=a.tiles.clear(s.x,s.y-22,p.cx,p.cy);
    if(!risky(kind)){
      if(s.claimed||!visible||dx>36||Math.abs(dy)>42)return;
      // Leave useful supplies in place until the player actually needs them.
      if(kind==='restorative'&&p.hp>=p.maxHp||kind==='focus'&&!a.skills.cooldowns.some(cd=>cd>.25)||
         kind==='supply'&&p.flasks>=p.maxFlasks)return;
      s.claimed=true;
      result.reward=(result.reward??0)+s.reward;
      if(kind==='restorative')p.hp=Math.min(p.maxHp,p.hp+Math.round(p.maxHp*.14));
      else if(kind==='focus')a.skills.refund(2.4,true);
      else p.flasks=Math.min(p.maxFlasks,p.flasks+1);
      const detail=kind==='restorative'?'Vida recuperada':kind==='focus'?'Habilitats recarregades':'Flascó reposat';
      result.message=s.name+' · '+detail+' · +'+s.reward+' brases';result.duration=2.4;
      return;
    }
    const [range,height,damage]=sceneInfo[kind];
    const start=()=>{
      s.phase='warning';s.t=s.warning;s.hit=false;a.cues.push('trap_warning');
      if(!result.message){result.message='Perill · '+s.name+' · Salta o esquiva';result.duration=2}
    };
    if(s.phase==='dormant'){
      if(visible&&dx<206&&Math.abs(dy)<80){s.delay-=dt;if(s.delay<=0)start()}
      return;
    }
    s.t-=dt;
    if(s.t<=0){
      if(s.phase==='warning'){s.phase='active';s.t=s.active*(this.fracture>=4?1.18:1)}
      else if(s.phase==='active'){s.phase='open';s.t=s.open}
      else if(s.phase==='open'){s.phase='rest';s.t=12}
      else if(visible&&dx<170){start()}
      else {s.phase='dormant';s.delay=.12}
    }
    if(!visible)return;
    if(s.phase==='open'&&dx<34&&Math.abs(dy)<36&&!s.claimed){
      s.claimed=true;result.reward=(result.reward??0)+s.reward;return;
    }
    if(s.phase!=='active'||dx>=range||dy< -9||dy>=height||p.roll>0)return;
    result.speed=Math.min(result.speed,s.slow);
    if(!s.hit&&p.damage(damage,s.x)){
      s.hit=true;a.cues.push(p.hp<=0?'die':'hurt');
      if(kind==='hex')for(let i=0;i<2;i++)a.skills.cooldowns[i]+=.65;
    }
  }

  aidHint(a:Arena){
    const p=a.p;
    const s=this.states.find(s=>!s.claimed&&s.mechanic&&!risky(s.mechanic)&&
      Math.abs(p.cx-s.x)<77&&Math.abs(p.y+p.h-s.y)<42&&a.tiles.clear(s.x,s.y-22,p.cx,p.cy));
    if(!s)return '';
    if(s.mechanic==='restorative')return p.hp>=p.maxHp?'Remei de camp · Es reserva fins que perdis vida':'Remei de camp · Apropa’t per recuperar vida';
    if(s.mechanic==='focus')return 'Recàrrega · Apropa’t si tens habilitats en espera';
    return 'Provisions · Reposa un flascó si te’n falta';
  }

  private drawScene(g:Phaser.GameObjects.Graphics,s:State,kind:SceneKind,time:number){
    const {x,y,phase,t}=s;
    const diamond=(h:number,color:number,alpha:number)=>
      g.lineStyle(2,color,alpha).beginPath().moveTo(x,y-h-11).lineTo(x+8,y-h)
        .lineTo(x,y-h+11).lineTo(x-8,y-h).closePath().strokePath();
    if(!risky(kind)){
      const color=kind==='restorative'?0x92eab7:kind==='focus'?0x9de8ef:0xffdc9e;
      // A grounded stone shelf with identifiable supplies, not a floating gem.
      g.fillStyle(0x171d24,.9).fillEllipse(x,y-1,31,5)
        .fillStyle(0x41494b).fillRect(x-9,y-11,18,11)
        .fillStyle(0x657069).fillRect(x-13,y-14,26,4)
        .fillStyle(0x30383b).fillRect(x-13,y-10,26,2)
        .fillStyle(0x899387,.78).fillRect(x-11,y-14,21,1)
        .fillStyle(0x616d64).fillRect(x-7,y-7,1,6).fillRect(x+4,y-8,3,1);
      if(!s.claimed){
        g.fillStyle(color,.10).fillEllipse(x,y-23,25,24);
        if(kind==='focus'){
          g.fillStyle(0x202c38).fillRect(x-8,y-31,16,17)
            .fillStyle(0x48677a).fillRect(x-6,y-29,12,14)
            .fillStyle(color).fillRect(x-2,y-28,3,6).fillRect(x-4,y-23,7,2).fillRect(x,y-22,2,5);
        }else{
          const width=kind==='restorative'?8:6;
          g.fillStyle(0x142323).fillRect(x-width,y-29,width*2,15).fillRect(x-4,y-36,8,7)
            .fillStyle(kind==='restorative'?0x40775c:0x9b6b42).fillRect(x-width+1,y-28,width*2-2,13)
            .fillStyle(0xb78d57).fillRect(x-4,y-36,8,3)
            .fillStyle(color).fillRect(x-width+2,y-26,1,7)
            .fillStyle(0xdac6a0).fillRect(x-5,y-25,10,7);
          if(kind==='restorative')g.fillStyle(0x376b4e).fillRect(x-1,y-24,2,5).fillRect(x-3,y-22,6,1);
          else g.fillStyle(0x815837).fillRect(x-2,y-23,4,3);
        }
      }
      return;
    }
    const [span,height,,color]=sceneInfo[kind];
    const active=phase==='active',warning=phase==='warning';
    const cue=active?0xff7965:warning?0xffcb76:color;
    // Keep the threat footprint visible ahead of the attack without masking the actor.
    g.fillStyle(0x302929,.95).fillRect(x-12,y-7,24,7);
    g.lineStyle(2,cue,active||warning?.92:.55)
      .beginPath().moveTo(x-span,y-3).lineTo(x-span,y-11).lineTo(x+span,y-11).lineTo(x+span,y-3).strokePath();
    if(warning){
      g.fillStyle(cue,.1).fillRect(x-span,y-height,span*2,height);
      g.fillStyle(0x26202a,.95).fillRect(x-21,y-30,42,5).fillStyle(cue).fillRect(x-20,y-29,40*Math.max(0,1-t/s.warning),3);
    }
    if(active){
      g.fillStyle(color,.26).fillRect(x-span,y-height,span*2,height);
      for(let j=0;j<7;j++){
        const xx=x-span+9+j*(span*2-18)/6;
        if(kind==='bolt'){
          const yy=y-20+j%2*8,len=12;
          g.lineStyle(2,cue,.82).lineBetween(xx-len,yy,xx+len,yy);
          g.fillStyle(cue,.89).fillTriangle(xx+len,yy-3,xx+len+4,yy,xx+len,yy+3);
        }else if(kind==='tide'||kind==='frost'){
          const yy=y-height+4+Math.sin(j*.9+time*3)*3;
          g.lineStyle(2,cue,.72).lineBetween(xx-11,yy,xx+11,yy);
        }else{
          const h=height*(.45+.50*Math.sin(j+time*5)**2);
          g.fillStyle(color,.73).fillTriangle(xx-3,y-10,xx+4,y-10,xx+2,y-h);
        }
      }
    }
    if(phase==='open'&&!s.claimed)diamond(24,0xa6ffdb,1);
  }

  draw(g:Phaser.GameObjects.Graphics,left:number,top:number,time:number){
    for(const s of this.states){
      const {x,y,theme,phase,t,color:[r,green,b]}=s;
      if(x<=left-100||x>=left+740||y<=top-80||y>=top+480)continue;
      if(s.mechanic){this.drawScene(g,s,s.mechanic,time);continue}
      const tint=(k:number)=>(Math.round(r*k)<<16)|(Math.round(green*k)<<8)|Math.round(b*k);
      const q=phase==='active'?1:phase==='warning'?Math.max(.15,1-t/s.warning):.1;
      g.lineStyle(2,tint(.48));
      for(const d of [-radius,0,radius])g.lineBetween(x+d-5,y-2,x+d+5,y-2);
      if(phase==='warning'||phase==='active'){
        const accent=phase==='active'?0xe87262:0xf5c168;
        g.fillStyle(accent,phase==='active'?.22:.1).fillRect(x-radius,y-8,radius*2,8);
        g.lineStyle(2,accent,phase==='active'?.85:.45+.35*Math.sin(t*9)**2).beginPath().moveTo(x-radius,y-4)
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
        g.fillStyle(0x8befd0,.18).fillCircle(x,y-16,22);
        g.lineStyle(2,0xa6ffdb,.94).beginPath().moveTo(x,y-28).lineTo(x+11,y-15)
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
