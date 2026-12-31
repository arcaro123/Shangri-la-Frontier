import {cartRailHeight,type CartProfile} from './cart-track';
import {clamp,overlap} from '../core/types';
import type {Enemy} from '../enemies/enemy';
import type {Arena} from './arena';
import {TILE as T,type Region} from './region';

export type HazardKind='cart'|'acid'|'crystal'|'dark'|'pendulum'|'boulder';
type Track=CartProfile&{stop?:boolean;tunnels?:boolean;shelf?:{x:number;y:number}};
export type BiomeHazard={
  kind:HazardKind;x:number;y:number;span:number;roof:number;size:number;track?:Track;
  time:number;state:'idle'|'warning'|'moving'|'spent';dir:number;px:number;py:number;used:boolean;cartNextDir?:number;
};
type Floor={col:number;row:number;roof:number};
const inside=(r:Region,col:number,row:number)=>r.grid[row]?.[col];
const free=(v?:string)=>v==='.'||v===' ';
const key=(x:number,y:number)=>x+':'+y;
const xOf=(col:number)=>col*T+T/2;

function protectedAt(r:Region,x:number,y:number){
  const at=(px:number,py:number,dx:number,dy:number)=>Math.abs(x-px)<dx&&Math.abs(y-py)<dy;
  if(at(...r.start,160,100)||at(...r.portal,160,100)||r.exitKey&&at(r.exitKey.x,r.exitKey.y,128,112))return true;
  if(r.exterior&&x/T>=r.exterior[0]&&x/T<=r.exterior[1])return true;
  if(r.lifts.some(l=>Math.abs(x-l.x)<96&&y>l.high-96&&y<l.low+96))return true;
  if(r.secrets.some(s=>(s.areas??[s.bounds]).some(([a,b,c,d])=>x>=a*T-80&&x<=c*T+80&&y>=b*T-80&&y<=d*T+80)))return true;
  return r.objects.some(o=>o.kind==='boss'||o.kind==='ambush'
    ?x>(o.left??o.x)-96&&x<(o.right??o.x)+96&&y>=(o.ceiling??o.y-14*T)-64&&y<=o.y+96
    :at(o.x,o.y,o.kind==='bench'?140:64,86))||
    (r.features??[]).some(o=>at(o.x,o.y,72,80));
}

export function hazardPlan(r:Region){
  if(![1,2,4,5,6].includes(r.id)||!r.routeLayout?.startsWith('compact-flat'))return [];
  const floors:Floor[]=[];
  for(let col=3;col<r.w-3;col++)for(let row=4;row<r.h-2;row++){
    if(inside(r,col,row)!=='#'||![1,2,3].every(i=>free(inside(r,col,row-i)))||protectedAt(r,xOf(col),row*T))continue;
    let roof=0;
    for(let n=4;n<=10;n++){
      const v=inside(r,col,row-n);
      if(v==='#'){roof=(row-n+1)*T;break}
      if(!free(v))break;
    }
    floors.push({col,row,roof});
  }
  const by=new Map(floors.map(f=>[key(f.col,f.row),f]));
  const priority=(f:Floor)=> ((Math.imul(f.col+29,73856093)^Math.imul(f.row+r.seed,19349663))>>>0);
  floors.sort((a,b)=>priority(a)-priority(b)||a.col-b.col||a.row-b.row);
  const out:BiomeHazard[]=[];
  const place=(kind:HazardKind,f:Floor,span:number,size:number,track?:Track,dir=1)=>{
    const x=xOf(f.col),y=f.row*T;
    out.push({kind,x,y,span,size,roof:f.roof,state:'idle',time:0,dir,px:x,py:y,track,used:false});
  };
  const away=(f:Floor,dist:number)=>out.every(o=>Math.abs(o.x-xOf(f.col))>=dist);
  // One short pool per section before filling any gaps. Dry land remains between pools.
  if(r.id===2){
    const W=Math.max(1,Math.floor(r.w/16));
    for(let col=0;col<r.w;col+=W){
      const f=floors.find(p=>p.col>=col&&p.col<col+W&&away(p,5*T)&&by.has(key(p.col-1,p.row))&&by.has(key(p.col+1,p.row)));
      if(f)place('acid',f,68+(f.col%3)*7,9);
    }
    return out;
  }
  const track=(f:Floor,d:number,down:boolean,limit:number):Track|undefined=>{
    let row=f.row,cols=[f.col],rows=[row],shelf:Track['shelf'];
    for(let i=1;i<=limit;i++){
      const col=f.col+d*i;
      let next=by.get(key(col,row));
      if(!next&&down)next=by.get(key(col,row+1));
      if(!next)break;
      row=next.row;cols.push(col);rows.push(row);
      if(i>=3&&next.row>f.row&&!shelf)for(let h=3;h<=5;h++){
        const above=row-h;
        if(!['#','='].includes(inside(r,col,above)??'')||!free(inside(r,col,above-1))||
          !free(inside(r,col,above-2))||!['#','='].includes(inside(r,col+d,above)??'')||
          !free(inside(r,col-d,above))||protectedAt(r,xOf(col),above*T))continue;
        shelf={x:xOf(col),y:above*T};break;
      }
    }
    if(!down){
      // A wall that blocks the full cart ends the chase; no fake mid-air break.
      if(cols.length<6||![-1,-2].every(j=>inside(r,cols[cols.length-1]+d,row+j)==='#'))return;
    }else if(cols.length<8||row===f.row||!shelf)return;
    const start=xOf(cols[0]),end=xOf(cols[cols.length-1]);
    return {start,end,ys:rows.map(y=>y*T),shelf};
  };
  if(r.id===1||r.id===6){
    if(r.mainHazard){
      const tr=r.mainHazard,col=Math.floor(tr.start/T),row=tr.ys[0]/T;
      const f=by.get(key(col,row))??{col,row,roof:0};
      place(r.id===1?'cart':'boulder',f,48,r.id===1?24:29,{...tr,stop:r.id!==1,tunnels:r.id===1},tr.dir);
      if(r.id===1){
        const initial=(Math.imul(r.seed>>>0,2654435761)>>>30)&1;
        out.at(-1)!.cartNextDir=initial?1:-1;
      }
    }
    for(const f of floors){
      if(out.filter(o=>o.kind==='cart'||o.kind==='boulder').length>=(r.id===1?4:r.biomeRooms?1:2)||!away(f,15*T))continue;
      // The new vaulted layouts need a rock-backed launch niche.
      if(r.id===6&&r.biomeRooms&&!f.roof)continue;
      for(const d of [1,-1]){
        const route=track(f,d,r.id===6,r.id===6?25:22);
        if(!route||out.some(o=>o.track&&Math.max(Math.min(o.track.start,o.track.end),Math.min(route.start,route.end))<
          Math.min(Math.max(o.track.start,o.track.end),Math.max(route.start,route.end))))continue;
        place(r.id===1?'cart':'boulder',f,48,r.id===1?24:29,route,d);break;
      }
    }
  }
  if(r.id!==1){
    const kind=r.id===4?'crystal':r.id===5?'dark':'pendulum';
    const limit=r.id===4?12:r.id===5?9:6;
    for(const f of floors){
      if(out.filter(o=>o.kind===kind).length>=limit)break;
      if(!away(f,kind==='crystal'?5*T:8*T))continue;
      if(kind!=='dark'&&(!f.roof||inside(r,f.col-1,f.roof/T-1)!=='#'||inside(r,f.col+1,f.roof/T-1)!=='#'))continue;
      if(kind!=='crystal'&&(!by.has(key(f.col-1,f.row))||!by.has(key(f.col+1,f.row))))continue;
      if(kind==='pendulum'&&f.row*T-f.roof<112)continue;
      if(kind==='dark'&&!by.has(key(f.col-2,f.row)))continue;
      const ways=[1,-1].filter(d=>[1,2,3,4,5].every(n=>by.has(key(f.col-d*n,f.row))));
      if(kind==='crystal'&&!ways.length)continue;
      place(kind,f,kind==='dark'?74:48,kind==='crystal'?(out.length%2===0?36:20):24,undefined,ways[0]??1);
    }
  }
  return out;
}

export const pendulumWarning=.72;
export const pendulumPosition=(o:BiomeHazard)=>{
  const time=o.state==='moving'?o.time:0;
  const angle=Math.cos(time*2.7)*.69*o.dir,len=o.y-o.roof-26;
  return [o.x+Math.sin(angle)*len,o.roof+Math.cos(angle)*len] as const;
};
export function trackHeight(tr:Track,x:number){
  if(tr.rail)return cartRailHeight(tr,x);
  const i=clamp(Math.abs(x-tr.start)/T,0,tr.ys.length-1),lo=Math.floor(i),mix=i-lo;
  return tr.ys[lo]+((tr.ys[lo+1]??tr.ys[lo])-tr.ys[lo])*mix;
}
/** Local amber signals lead the cart, not the player. Keep a little light
 * immediately behind the wheels so it reads as the same passing convoy. */
export function cartLampActive(o:BiomeHazard,x:number){
  if(o.kind!=='cart'||!o.track?.tunnels)return false;
  const ahead=(x-o.px)*o.dir;
  return (o.state==='warning'||o.state==='moving')&&ahead>=-28&&ahead<=310;
}
export function cartLamps(tr:Track){
  const lo=Math.min(tr.start,tr.end),hi=Math.max(tr.start,tr.end),out:number[]=[];
  for(let x=lo+78;x<=hi-68;x+=144)out.push(x);
  return out;
}
/** Signals stand on the nearest bedrock shelf, not on the sloping rail. */
export function cartLampFloor(tr:Track,x:number){
  return tr.ys[Math.min(tr.ys.length-1,Math.round(Math.abs(x-tr.start)/T))];
}
/** In the main gallery both mouths swallow the cart; the masonry is an
 * opening into the background, not an obstruction to the player. */
export function cartInsideMouth(o:BiomeHazard){
  return o.kind==='cart'&&o.track?.tunnels&&Math.min(Math.abs(o.px-o.track.start),Math.abs(o.px-o.track.end))<19;
}
const cartEntryChance=.2;
type CartTraffic={random:number;wait:number;onRail:boolean;warned:boolean};
function trafficRoll(t:CartTraffic){
  t.random=(Math.imul(t.random,1664525)+1013904223)>>>0;
  return t.random/4294967296;
}
export function crystalDelay(o:BiomeHazard){return o.size>=32?.48:.31}
export class BiomeHazards{
  readonly items:BiomeHazard[];
  private readonly impacts=new WeakMap<BiomeHazard,WeakMap<Enemy,number>>();
  private readonly traffic=new WeakMap<BiomeHazard,CartTraffic>();
  clock=0;
  traction=1;
  notice?:string;
  constructor(private readonly region:Region){
    this.items=hazardPlan(region);
    for(const o of this.items)if(o.track?.tunnels)this.traffic.set(o,this.newTraffic(o));
  }
  private newTraffic(o:BiomeHazard){
    const t={random:(Math.imul(this.region.seed,0x45d9f3b)^Math.imul(o.x,0x9e3779b1))>>>0,wait:0,onRail:false,warned:false};
    t.wait=5+trafficRoll(t)*4;
    return t;
  }
  /** The falling-crystal cue gets an attack window of its own. Exclude
   * traps in another gallery and leave already committed enemies alone. */
  crystalWindow({tiles}:Arena,x:number,feet:number){
    return this.region.id===4&&this.items.some(o=>o.kind==='crystal'&&
      (o.state==='warning'||o.state==='moving')&&Math.abs(o.x-x)<116&&Math.abs(o.y-feet)<68&&
      tiles.clear(x,feet-28,o.x,o.y-28));
  }
  reset(){
    for(const o of this.items){
      o.state='idle';o.time=0;o.px=o.x;o.py=o.y;
      if(o.track?.tunnels)this.traffic.set(o,this.newTraffic(o));
    }
    this.traction=1;
  }
  light(a:Arena){
    const {p,tiles}=a;
    const o=this.items.find(o=>o.kind==='dark'&&!o.used&&Math.abs(p.cx-(o.x-o.span+14))<27&&Math.abs(p.y+p.h-o.y)<42&&tiles.clear(p.cx,p.cy,o.x-o.span+14,o.y-29));
    if(!o)return false;
    o.used=true;o.state='spent';o.time=0;a.cues.push('spell');return true;
  }
  step(a:Arena,dt:number,blocked=false){
    const {p,tiles}=a;
    this.traction=1;this.notice=undefined;
    if(blocked||p.hp<=0){for(const o of this.items)if(o.state==='warning'||o.state==='moving'){o.state='idle';o.time=0;o.px=o.x;o.py=o.y}return}
    const hit=(o:BiomeHazard,x:number,y:number,w:number,h:number,n:number,enemyDamage=n)=>{
      const box={x:x-w/2,y,w,h};
      if(Math.abs(x-p.cx)<830&&Math.abs(y-p.cy)<550){
        let touched=this.impacts.get(o);
        if(!touched){touched=new WeakMap();this.impacts.set(o,touched)}
        const cooldown=touched;
        a.sceneryHit(box,enemyDamage*a.f.unit,x,y+h/2,e=>{
          if(this.clock<(cooldown.get(e)??0))return false;
          cooldown.set(e,this.clock+(o.kind==='cart'||o.kind==='boulder'||o.kind==='crystal'?10:.82));return true;
        });
      }
      if(p.roll>0&&o.kind!=='acid'||!overlap(box,p.hurtbox())||!tiles.clear(x,y+h/2,p.cx,p.cy))return false;
      const before=p.hp;
      if(!p.damage(n,x))return false;
      if(p.hp<before){a.cues.push(p.hp<=0?'die':'hurt');a.label(p.cx,p.y-6,'-'+Math.round(before-p.hp),'#ff6657')}
      return true;
    };
    this.clock+=dt;
    for(const o of this.items){
      const dx=p.cx-o.x,feet=p.y+p.h,dy=feet-o.y;
      if(o.kind==='acid'){
        hit(o,o.x,o.y-8,o.span,10,1.3);
        continue;
      }
      if(o.kind==='pendulum'){
        if(o.state==='idle'&&Math.abs(dx)<232&&Math.abs(dy)<80&&tiles.clear(o.x,o.y-25,p.cx,p.cy)){
          o.state='warning';o.time=0;a.cues.push('trap_warning');
          this.notice??='Pèndol · Espera que passi o esquiva';
        }else if(o.state==='warning'){
          o.time+=dt;
          if(o.time>=pendulumWarning){o.state='moving';o.time=0}
        }else if(o.state==='moving'){
          // The suspended chain is safe. Only the visible head can connect.
          o.time+=dt;
          const [x,y]=pendulumPosition(o);
          hit(o,x,y-10,32,24,1.65);
        }
        continue;
      }
      if(o.kind==='dark'){
        const standing=Math.abs(dx)<o.span&&Math.abs(dx+o.span-14)>25&&Math.abs(dy)<64&&tiles.clear(o.x,o.y-18,p.cx,p.cy);
        o.time=standing&&!o.used?Math.min(3,o.time+dt):Math.max(0,o.time-dt*1.6);
        if(!o.used&&o.time>=1.15){this.traction=.68;hit(o,o.x,o.y-60,o.span*2,64,1)}
        continue;
      }
      const tr=o.track,traffic=this.traffic.get(o);
      let entered=false;
      if(tr&&traffic){
        const lo=Math.min(tr.start,tr.end),hi=Math.max(tr.start,tr.end),railY=trackHeight(tr,p.cx);
        // Hysteresis keeps a footstep at the sill from rolling repeatedly.
        const margin=traffic.onRail?25:8,vertical=traffic.onRail?100:67;
        const onRail=p.cx>=lo-margin&&p.cx<=hi+margin&&Math.abs(feet-railY)<vertical&&
          tiles.clear(p.cx,p.cy,clamp(p.cx,lo,hi),railY-28);
        entered=onRail&&!traffic.onRail;
        traffic.onRail=onRail;
        const ahead=(p.cx-o.px)*o.dir;
        if(!traffic.warned&&onRail&&(o.state==='warning'||o.state==='moving')&&ahead>=-50&&ahead<=310){
          traffic.warned=true;a.cues.push('trap_warning');
          this.notice??='Vagoneta · Surt del rail o salta';
        }
      }
      if(o.state==='spent'){
        o.time+=dt;
        if(o.track?.tunnels&&o.time>=7){o.state='idle';o.time=0}
        continue;
      }
      const was=o.state;
      if(was==='idle'){
        let trigger=false;
        if(tr&&traffic){
          const lo=Math.min(tr.start,tr.end),hi=Math.max(tr.start,tr.end);
          o.time+=dt;
          trigger=o.time>=traffic.wait||(entered&&trafficRoll(traffic)<cartEntryChance);
          if(trigger){
            o.dir=o.cartNextDir??o.dir;o.cartNextDir=-o.dir;
            o.px=o.dir>0?lo:hi;o.py=trackHeight(tr,o.px);
            this.impacts.delete(o);traffic.warned=false;traffic.wait=5+trafficRoll(traffic)*4;
          }
        }else if(tr){
          const lead=dx*o.dir;
          trigger=(o.kind==='cart'||p.vx*o.dir>35)&&lead>(o.kind==='cart'?66:86)&&lead<(o.kind==='cart'?187:233)&&
            Math.abs(dy)<80&&tiles.clear(o.x+o.dir*16,o.y-32,p.cx,p.cy);
        }else{
          // Trigger against the fixed ceiling anchor. Faster small tips can
          // meet a running player; heavier tips lag behind. Braking is a real choice.
          const lead=-dx*Math.sign(p.vx);
          const height=o.y-o.roof-o.size, rate=o.size>=32?256:365;
          const flight=(Math.sqrt(rate*rate+4*810*height)-rate)/(2*810);
          const target=Math.abs(p.vx)*(crystalDelay(o)+flight)-(o.size>=32?60:5);
          trigger=lead>Math.max(28,target-18)&&lead<target+16&&Math.abs(p.vx)>80&&
            Math.abs(dy)<64&&tiles.clear(o.x,o.roof+6,o.x,o.y-10)&&tiles.clear(o.x,o.y-40,p.cx,p.cy);
          if(trigger){o.px=o.x;o.py=o.roof}
        }
        if(trigger){
          o.state='warning';o.time=0;
          if(traffic)continue; // The fanals still lead the cart; HUD and sound are local.
          a.cues.push('trap_warning');
          this.notice??=o.kind==='cart'?'Vagoneta · Surt del rail o salta':
            o.kind==='boulder'?'Roca en moviment · Salta al replà elevat':'Cristall a punt de caure · Frena o esquiva';
        }
        continue;
      }
      o.time+=dt;
      if(was==='warning'){
        if(o.time>=(tr?(tr.tunnels?.87:o.kind==='cart'?.55:.72):crystalDelay(o))){o.time=0;o.state='moving';o.py=tr?trackHeight(tr,o.px):o.roof}
        continue;
      }
      if(tr){
        const grade=tr.rail?(trackHeight(tr,o.px+16*o.dir)-trackHeight(tr,o.px-16*o.dir))/32:0;
        const speed=o.kind==='cart'?390+grade*125:Math.min(475,280+o.time*142);
        const next=o.px+speed*dt*o.dir;
        const stop=tr.tunnels?(o.dir>0?Math.max(tr.start,tr.end):Math.min(tr.start,tr.end)):tr.end+(o.kind==='cart'?6:0)*o.dir;
        o.px=o.dir>0?Math.min(next,stop):Math.max(next,stop);
        o.py=trackHeight(tr,o.px);
        if(!cartInsideMouth(o)&&(o.kind==='cart'||Math.abs(o.px-o.x)>o.size))
          hit(o,o.px,o.py-o.size*1.8,o.size*1.8,o.size*1.8,o.kind==='cart'?3.2:p.maxHp/a.f.unit*2,o.kind==='cart'?3.2:5.5);
        if(o.px===stop){o.state='spent';o.time=0}
      }else{
        const old=o.py+o.size;
        o.py=Math.min(o.y-o.size,o.roof+o.time*(o.size>=32?256:365)+o.time*o.time*810);
        hit(o,o.x,old-o.size,o.size*.72,Math.max(o.size,o.py+o.size-old+o.size),o.size>=32?2.8:1.55);
        if(o.py>=o.y-o.size){o.state='spent';o.time=0;if(o.size>=32)hit(o,o.x,o.y-19,54,23,1.35)}
      }
    }
  }
}
