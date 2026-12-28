import type {Fixture} from '../core/types';
import type {Expedition} from '../world/expedition';
import {WorldRandom} from '../world/generation/random';
import type {Campaign,Journey} from './journey';
import {blueprint,lootPool} from '../progression/armory';
import {common,copyGear,fromChest,type Gear} from '../weapons/gear';
import {guardianRelic} from '../weapons/guardian-arms';
export type {Gear} from '../weapons/gear';

export type Offer={item:Gear;price:number;sold:boolean};
export type RefugeState={destination:number;reward:number;offers:Offer[];left:Gear[];serial:number;renewed:boolean;confirmed:boolean};
const need='No tens prou brases.';
const {max,min}=Math;


function available(f:Fixture,rules:Campaign,item:Gear){
  const affixes=f.rules!.affixes;
  const used=new Set(item.mods.map(k=>affixes[k][1]));
  return (rules.compatible[item.id]??[]).filter(k=>!used.has(affixes[k][1]));
}

function roll(f:Fixture,rules:Campaign,id:string,tier:number,rng:WorldRandom):Gear{
  const rare=tier===0?0:.7+tier*.65;
  const weights=[58-7*tier-rare,29,11+4*tier,2+3*tier,rare];
  const [q]=rng.weighted(weights.map((w,i)=>[i,w] as [number,number]));
  const item:Gear={id,q,mods:[]};
  for(let i=0;i<(q===4?2:q);i++){
    const options=available(f,rules,item);
    if(!options.length)break;
    item.mods.push(rng.choice(options));
  }
  return item;
}

export function stock(f:Fixture,j:Journey,seed:number,id:number,cycle:number){
  const rng=new WorldRandom(seed*65537+id*1021+cycle*31337);
  const tier=min(4,max(0,f.difficultyRules!.tiers[id]));
  // All weapons are unlocked in the exploration preview.
  const pool=lootPool(f,j.home).sort(),used=new Set<string>();
  const offers:Offer[]=[];
  for(const category of ['melee','ranged','magic']){
    const remaining=pool.filter(k=>!used.has(k));
    if(!remaining.length)break;
    const matching=remaining.filter(k=>f.weapons[k].kind===category);
    const key=rng.choice(matching.length?matching:remaining);
    used.add(key);
    const item=guardianRelic(key)?common(key):roll(f,j.data,key,tier,rng);
    item.finish=fromChest(key,seed,id,cycle,offers.length).finish;
    offers.push({item,price:65+15*tier+30*item.q,sold:false});
  }
  return offers;
}

/** One refuge per completed biome. Entering settles promises once. Leaving
 * grants the route bonus and locks this instance against stale clicks. */
export class Refuge{
  readonly j:Journey;
  readonly reward:number;
  readonly gear:Gear[];
  readonly left:Gear[]=[];
  offers:Offer[];
  private serial=0;
  renewed=false;
  confirmed=false;
  private departed=false;
  readonly destination:number;
  constructor(readonly g:Expedition,private readonly selected?:number,stored?:RefugeState){
    const destination=this.destination=selected??g.routes[0];
    const j=g.journey;
    if(!j||!g.unlocked||!g.departure||!g.routes.includes(destination)||g.refuge||j.completed.has(g.r.id))throw Error('Refugi no disponible');
    this.j=j;
    g.refuge=this;
    if(stored&&j.gear){
      this.gear=j.gear;
      this.reward=stored.reward;
      this.offers=stored.offers.map(o=>({...o,item:copyGear(o.item)}));
      this.left=stored.left.map(copyGear);
      this.serial=stored.serial;this.renewed=stored.renewed;this.confirmed=stored.confirmed;
      return;
    }
    j.cells=g.cells;j.maxHp=g.arena.p.maxHp;j.fragments=g.features.fragments;
    j.ranks={...g.f.modifiers?.ranks};
    this.gear=j.gear=g.arena.p.kit.map((id,i)=>{
      const item=g.f.modifiers?.gear?.[i];
      return item?.id===id?copyGear(item):common(id);
    });
    let reward=j.take('delivery');
    for(const k of ['traveler','missing'])if(j.benefits[k]){
      reward+=j.take(k);j.deliveries.add(k);
    }
    j.cells+=reward;this.reward=reward;
    this.offers=stock(g.f,j,g.r.seed,g.r.id,0);
  }
  state():RefugeState{
    return {destination:this.destination,reward:this.reward,offers:this.offers,left:this.left,
      serial:this.serial,renewed:this.renewed,confirmed:this.confirmed};
  }
  unlockWeapon(id:string){
    const h=this.j.home;
    if(this.departed||!h)return 'No hi ha cap expedició activa.';
    const result=blueprint(h,this.g.f,id,this.j.cells);
    this.j.cells-=result.spent;
    return result.error;
  }
  reserve(amount:number){
    const h=this.j.home;
    if(this.departed||!h||!Number.isSafeInteger(amount)||amount<1||amount>this.j.cells||h.emberReserve+amount>1e9)return need;
    h.emberReserve+=amount;this.j.cells-=amount;
    return '';
  }
  price(i:number){return max(1,this.offers[i].price-(this.j.benefits.trade??0))}
  renew(){
    if(this.departed||this.renewed)return 'Ja has renovat les ofertes.';
    if(this.j.cells<45)return need;
    this.offers=stock(this.g.f,this.j,this.g.r.seed,this.g.r.id,1);
    this.j.cells-=45;this.renewed=true;return '';
  }
  buy(i:number,slot:0|1){
    const o=this.offers[i];
    if(this.departed||!o||o.sold)return 'Aquesta oferta ja no està disponible.';
    if(o.item.id===this.gear[1-slot].id)return 'Ja tens aquesta arma a l’altra mà.';
    const price=this.price(i);
    if(this.j.cells<price)return need;
    this.j.cells-=price;this.j.take('trade');o.sold=true;
    this.left.push(this.gear[slot]);this.gear[slot]=o.item;
    return '';
  }
  swap(i:number,slot:0|1){
    const item=this.left[i];
    if(this.departed||!item||item.id===this.gear[1-slot].id)return 'No pots equipar aquesta arma.';
    this.left[i]=this.gear[slot];this.gear[slot]=item;return '';
  }
  cost(slot:0|1){
    const q=this.gear[slot].q;
    return q<3?max(1,75+45*q-(this.j.benefits.forge??0)):undefined;
  }
  forge(slot:0|1){
    const cost=this.cost(slot),item=this.gear[slot];
    if(this.departed||cost===undefined)return 'Qualitat màxima de la forja.';
    if(this.j.cells<cost)return need;
    const pool=available(this.g.f,this.j.data,item);
    if(!pool.length)return 'No hi ha modificadors compatibles.';
    const rng=new WorldRandom(this.g.r.seed*131071+this.g.r.id*65537+this.serial*149);
    item.mods.push(rng.choice(pool));item.q++;this.serial++;
    this.j.cells-=cost;this.j.take('forge');
    return '';
  }
  unlocked(key:string){
    const spec=this.j.data.mutations[key];
    return !!spec&&(this.j.completed.size+1>=spec[2]||this.j.mutations.includes(key));
  }
  confirm(keys:string[]){
    if(this.departed||keys.length>3||new Set(keys).size!==keys.length||keys.some(k=>!this.unlocked(k)))return 'Tria fins a tres mutacions disponibles.';
    if(keys.length===this.j.mutations.length&&keys.every(k=>this.j.mutations.includes(k)))return '';
    const cost=this.confirmed?40:0;
    if(this.j.cells<cost)return need;
    this.j.cells-=cost;this.confirmed=true;this.j.mutations=keys.slice();return '';
  }
  leave(id:number){
    if(this.departed||(this.selected!==undefined&&this.selected!==id)||!this.g.routes.includes(id)||this.j.completed.has(id))return false;
    this.departed=true;this.j.completed.add(this.g.r.id);
    const [kind,n]=this.j.data.bonuses[id];
    if(kind==='health')this.j.maxHp+=n;else this.j.cells+=n;
    this.j.cells+=this.j.take('route');
    return true;
  }
}
