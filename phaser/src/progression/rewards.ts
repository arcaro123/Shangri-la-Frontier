import type {Expedition} from '../world/expedition';
import {brases} from './currency';

type Drop={x:number;y:number;value:number};
type Flight={x:number;y:number;value:number;at:number;paid:boolean;size:number;phase:number};
const ANIMATION=.60;

/** One persisted amount per earned drop. Sparks are presentation only, so a
 * reload, skipped animation, or two sparks reaching you cannot pay twice. */
export class Rewards{
  readonly shards:{key:string;x:number;y:number}[]=[];
  readonly drops:Drop[]=[];
  readonly defeated=new Set<string>();
  private flights:Flight[]=[];
  private pendingTime=new WeakMap<Drop,number>();
  private time=0;
  private serial=0;
  constructor(private run:Expedition){
    const {r,journey:j}=run;
    if(j?.home&&r.id>=0){
      for(const [index,b] of r.objects.filter(o=>o.kind==='bench').entries()){
        const key=[r.seed,r.id,index].join(':');
        if(j.home.shards.includes(key))continue;
        const ty=Math.floor(b.y/32);
        for(const dx of [5,-5,4,-4,2,-2,0]){
          const tx=Math.floor(b.x/32)+dx;
          if(!['#','='].includes(r.grid[ty]?.[tx])||r.grid[ty-1]?.[tx]!=='.'||r.grid[ty-2]?.[tx]!=='.')continue;
          this.shards.push({key,x:tx*32+16,y:ty*32-24});break;
        }
      }
    }
    this.bind();
  }
  bind(){
    const {journey:j,arena:a,r}=this.run,h=j?.home;
    if(r.id<0)return;
    a.onKill=(e,uncredited)=>{
      if(this.defeated.has(e.spec.id))return;
      this.defeated.add(e.spec.id);
      if(uncredited)return;
      if(h){
        h.kills++;h.defeated[e.spec.sheet]=(h.defeated[e.spec.sheet]??0)+1;
        const guardian=e.spec.boss?a.f.guardianId:undefined;
        const beast=guardian??'Beast_'+e.spec.sheet;
        if(beast!==e.spec.sheet)h.defeated[beast]=(h.defeated[beast]??0)+1;
        const wid=e.lastWeapon;
        if(wid&&a.f.weapons[wid])h.mastery[wid]=Math.min(36,(h.mastery[wid]??0)+1);
        if(e.spec.boss&&a.f.guardianId==='KingBoss')this.run.features.fragments+=40;
      }
      const n=e.spec.boss?26:Math.min(14,e.spec.cells??0);
      if(n)this.earn(e.cx,e.cy,n*Math.max(1,Math.floor((e.spec.cells??0)/n)),false);
    };
  }
  earn(x:number,y:number,value:number,paid:boolean){
    if(value<=0)return;
    const size=Math.max(2,Math.min(9,Math.ceil(Math.log2(value+1))));
    const flight={x,y,value,at:this.time,paid,size,phase:++this.serial};
    if(this.flights.length>=100)this.flights.shift();
    this.flights.push(flight);
    if(paid)this.run.cells+=value; // Opening a chest remains atomic for saves.
    else{
      const drop={x,y,value};
      this.drops.push(drop);this.pendingTime.set(drop,this.time+ANIMATION);
    }
  }
  settle(){
    // Exiting immediately after a kill must not lose anything still flying.
    const pending=this.drops.reduce((sum,d)=>sum+d.value,0);
    this.run.cells+=pending;this.drops.length=0;
  }
  update(dt=1/60){
    const {arena:a,journey:j}=this.run,p=a.p;
    this.time+=Math.min(.10,Math.max(0,dt));
    if(p.hp<=0)return;
    if(j?.home)for(let i=this.shards.length-1;i>=0;i--){
      const s=this.shards[i];
      if(Math.hypot(s.x-p.cx,s.y-p.cy)>48)continue;
      j.home.shards.push(s.key);this.shards.splice(i,1);
      this.run.features.fragments++;a.cues.push('pickup');this.run.say('Fragment de memòria  +1');
    }
    for(let i=this.drops.length-1;i>=0;i--){
      const d=this.drops[i],deadline=this.pendingTime.get(d);
      if(deadline===undefined){
        // A saved pending drop resumes its animation once from the original point.
        this.pendingTime.set(d,this.time+ANIMATION);
        this.flights.push({...d,at:this.time,paid:false,size:Math.min(9,Math.max(2,Math.ceil(Math.log2(d.value+1)))),phase:++this.serial});
        continue;
      }
      if(this.time<deadline)continue;
      this.run.cells+=d.value;this.drops.splice(i,1);a.cues.push('pickup');
      a.label(p.cx,p.y-12,'+'+brases(d.value),'#ffdf95');
    }
    this.flights=this.flights.filter(f=>{
      if(this.time-f.at<ANIMATION)return true;
      if(f.paid){a.cues.push('pickup');a.label(p.cx,p.y-12,'+'+brases(f.value),'#ffdf95')}
      return false;
    });
  }
  sparks(reduced:boolean){
    const {p}=this.run.arena;
    const result:{x:number;y:number;tx:number;ty:number;str:number}[]=[];
    for(const f of this.flights){
      const t=Math.max(0,Math.min(1,(this.time-f.at)/ANIMATION));
      if(t>=1)continue;
      for(let i=0;i<(reduced?Math.min(3,f.size):f.size);i++){
        const angle=(i*2.399963+f.phase*.87),rise=reduced?10:29+i*2;
        const pos=(u:number)=>{
          const pull=Math.min(1,Math.pow(u,1.9));
          const spread=Math.sin(Math.PI*u)*(reduced?6:14+i*2);
          return [f.x+(p.cx-f.x)*pull+Math.cos(angle)*spread,
            f.y+(p.cy-4-f.y)*pull-rise*Math.sin(Math.PI*u)+Math.sin(angle)*spread*.65];
        };
        const [x,y]=pos(t),[tx,ty]=pos(Math.max(0,t-.11));
        result.push({x,y,tx,ty,str:1-(i%3)*.17});
      }
    }
    return result;
  }
}
