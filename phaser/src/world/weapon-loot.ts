import type {Gear,GearSlot} from '../weapons/gear';
import {copyGear,fromChest,gearAt} from '../weapons/gear';
import {lootPool} from '../progression/armory';
import {guardianRelic} from '../weapons/guardian-arms';
import {WorldRandom} from './generation/random';
import type {Expedition} from './expedition';
import type {Landmark} from './region';

export type WeaponDrop={x:number;y:number;gear:Gear;pillar?:number};
type Toss={x:number;y:number;at:number};

/** Positions on walkable floor are chosen from the available side(s) of the
 * chest. Never throw an item through a wall or off into a lower gallery. */
export class WeaponLoot{
  readonly drops:WeaponDrop[]=[];
  readonly tosses=new WeakMap<WeaponDrop,Toss>();
  selected?:WeaponDrop;
  readonly pillars:WeaponDrop[]=[];
  preparePillars(){
    const {r,f,journey}=this.run;
    for(const [index,o] of r.objects.entries()){
      if(!o.reward?.pillars)continue;
      const available=[...new Set(lootPool(f,journey?.home).filter(id=>journey?.free||!guardianRelic(id)))];
      // The starting armory already has at least three eligible weapons.
      const random=new WorldRandom(r.seed*12919+r.id*1291+index);
      const pool=random.shuffle(available);
      if(pool.length<3)continue;
      const {xs,y}=o.reward.pillars;
      xs.forEach((x,i)=>this.pillars.push({
        x,y,pillar:index,gear:fromChest(pool[i],r.seed,r.id,x,y)
      }));
    }
  }
  open(d:WeaponDrop){return d.pillar===undefined||!this.run.cleared.has(d.pillar)}
  private canReach(d:WeaponDrop){
    const {p,tiles}=this.run.arena,targetY=d.y-16;
    return Math.abs(p.cx-d.x)<=(d.pillar===undefined?48:42)&&Math.abs(p.cy-targetY)<=44&&
      tiles.clear(p.cx,p.cy,d.x,targetY);
  }
  constructor(private run:Expedition){}
  spawn(o:Landmark,id:string,exact?:Gear){
    const {arena:{tiles,p},r}=this.run,{x,y}=o;
    const sign=p.cx<x?1:-1;
    const safe=(a:number)=>{
      const col=Math.floor(a/tiles.size),row=Math.floor((y+1)/tiles.size);
      return ['#','='].includes(tiles.tile(col,row))&&
        !tiles.solid(a-6,y-15)&&!tiles.solid(a+6,y-15)&&tiles.clear(x,y-20,a,y-20);
    };
    const end=[36,-36,24,-24].map(offset=>x+offset*sign).find(safe)??x;
    const drop={x:end,y,gear:exact?copyGear(exact):fromChest(id,r.seed,r.id,x,y)};
    this.drops.push(drop);
    this.tosses.set(drop,{x,y:y-18,at:this.run.arena.ticks});
  }
  nearest(){
    const p=this.run.arena.p;
    let best:WeaponDrop|undefined,score=Infinity;
    for(const group of [this.pillars,this.drops])for(const d of group){
      if(!this.open(d)||!this.canReach(d))continue;
      const distance=Math.abs(p.cx-d.x)+Math.abs(p.cy-d.y+16);
      if(distance>=score)continue;
      best=d;score=distance;
    }
    return best;
  }
  choose(drop:WeaponDrop){this.selected=drop}
  cancel(){this.selected=undefined}
  allowed(drop:WeaponDrop,slot:GearSlot){
    return drop.gear.id!==this.run.arena.p.kit[1-slot];
  }
  exchange(slot:GearSlot){
    const {run}=this,drop=this.selected,p=run.arena.p;
    if(!drop||p.hp<=0||run.active||!this.allowed(drop,slot))return false;
    const pillar=drop.pillar;
    if(pillar===undefined?!this.drops.includes(drop):
      !this.pillars.includes(drop)||!this.open(drop)||!this.canReach(drop))return false;
    const slots=[0,1].map(s=>copyGear(gearAt(run.f,p.kit,s as GearSlot)));
    const dropped=slots[slot],picked=copyGear(drop.gear);
    slots[slot]=picked;
    p.kit[slot]=picked.id;
    p.attack=null;p.combo=p.comboT=p.attackBuffer=p.lunge=0;
    run.f.modifiers={...run.f.modifiers,gear:slots};
    if(pillar===undefined)drop.gear=dropped;
    else {
      run.cleared.add(pillar); // Seal the entire set only once the swap is committed.
      run.say('Arma equipada · '+run.f.weapons[picked.id].name,3);
      this.drops.push({x:drop.x,y:drop.y,gear:dropped});
    }
    this.cancel();
    run.arena.cues.push('pickup');
    return true;
  }
  visual(d:WeaponDrop){
    const a=this.tosses.get(d),tick=this.run.arena.ticks;
    if(!a||tick<a.at||tick-a.at>=21)return {x:d.x,y:d.y-7,angle:-24};
    const t=(tick-a.at)/21;
    return {x:a.x+(d.x-a.x)*t,y:a.y+(d.y-7-a.y)*t-24*4*t*(1-t),angle:-185+161*t};
  }
}
