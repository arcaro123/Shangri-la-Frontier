import type {Expedition} from '../world/expedition';
import {WorldRandom} from '../world/generation/random';

export class Rewards{
  readonly shards:{key:string;x:number;y:number}[]=[];
  readonly drops:{x:number;y:number;value:number}[]=[];
  readonly defeated=new Set<string>();
  constructor(private run:Expedition){
    const {r,journey:j}=run;
    if(!j?.home||r.id<0)return;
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
    this.bind();
  }
  bind(){
    const {journey:j,arena:a,r}=this.run,h=j?.home;
    if(!h||r.id<0)return;
    a.onKill=e=>{
      if(this.defeated.has(e.spec.id))return;
      this.defeated.add(e.spec.id);
      h.kills++;h.defeated[e.spec.sheet]=(h.defeated[e.spec.sheet]??0)+1;
      const wid=e.lastWeapon;
      if(wid&&a.f.weapons[wid])h.mastery[wid]=Math.min(36,(h.mastery[wid]??0)+1);
      const n=e.spec.boss?26:Math.min(14,e.spec.cells??0);
      if(n)this.drops.push({x:e.cx,y:e.cy,value:n*Math.max(1,Math.floor((e.spec.cells??0)/n))});
      if(e.spec.boss){
        const locked=Object.keys(a.f.weapons).filter(k=>!h.unlocked.includes(k));
        if(locked.length){
          const id=new WorldRandom(r.seed*67+r.id+h.kills).choice(locked);
          h.unlocked.push(id);a.label(e.cx,e.y,'+ '+a.f.weapons[id].name,'#ffd989');
        }
        if(a.f.guardianId==='KingBoss')this.run.features.fragments+=40;
      }
    };
  }
  update(){
    const {arena:a,journey:j}=this.run,p=a.p;
    if(!j?.home||p.hp<=0)return;
    for(let i=this.shards.length-1;i>=0;i--){
      const s=this.shards[i];
      if(Math.hypot(s.x-p.cx,s.y-p.cy)>48)continue;
      j.home.shards.push(s.key);this.shards.splice(i,1);
      this.run.features.fragments++;a.cues.push('pickup');this.run.say('Fragment de memòria  +1');
    }
    for(let i=this.drops.length-1;i>=0;i--){
      const d=this.drops[i],dx=p.cx-d.x,dy=p.cy-d.y,n=Math.hypot(dx,dy);
      if(n<180){d.x+=dx*.14;d.y+=dy*.14}
      if(n>28)continue;
      this.run.cells+=d.value;this.drops.splice(i,1);a.cues.push('pickup');
      a.label(p.cx,p.y-12,'+'+d.value,'#9bfff2');
    }
  }
}
