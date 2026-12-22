import type {Gear,GearSlot} from '../weapons/gear';
import {copyGear,fromChest,gearAt} from '../weapons/gear';
import type {Expedition} from './expedition';
import type {Landmark} from './region';

export type WeaponDrop={x:number;y:number;gear:Gear};
type Toss={x:number;y:number;at:number};

/** Positions on walkable floor are chosen from the available side(s) of the
 * chest. Never throw an item through a wall or off into a lower gallery. */
export class WeaponLoot{
  readonly drops:WeaponDrop[]=[];
  readonly tosses=new WeakMap<WeaponDrop,Toss>();
  selected?:WeaponDrop;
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
    const {arena:{p,tiles}}=this.run;
    let best:WeaponDrop|undefined,score=Infinity;
    for(const d of this.drops){
      const dx=Math.abs(p.cx-d.x),dy=Math.abs(p.cy-d.y+16);
      if(dx>48||dy>44||dx+dy>=score||!tiles.clear(p.cx,p.cy,d.x,d.y-16))continue;
      best=d;score=dx+dy;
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
    if(!drop||!this.drops.includes(drop)||p.hp<=0||run.active||!this.allowed(drop,slot))return false;
    const slots=[0,1].map(s=>copyGear(gearAt(run.f,p.kit,s as GearSlot)));
    const dropped=slots[slot],picked=copyGear(drop.gear);
    slots[slot]=picked;
    p.kit[slot]=picked.id;
    p.attack=null;p.combo=p.comboT=p.attackBuffer=p.lunge=0;
    run.f.modifiers={...run.f.modifiers,gear:slots};
    drop.gear=dropped; // Same location; there is never a duplicated or lost item.
    this.cancel();
    const h=run.journey?.home;
    if(h&&!h.unlocked.includes(picked.id))h.unlocked.push(picked.id);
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
