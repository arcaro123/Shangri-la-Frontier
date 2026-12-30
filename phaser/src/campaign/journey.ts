import type {Legacy} from '../narrative/history';
import type {CombatModifiers} from '../core/types';
import type {Discipline,Feature,Point} from '../world/region';
import {WorldRandom} from '../world/generation/random';

export interface Option{label:string;detail:string;cost?:number;effect?:string;amount?:number}
export interface Encounter{
  title:string;description:string;scene:string;prop?:string;npc?:string;choices:Option[];
}
export interface Campaign{
  scenes:Record<string,Encounter>;
  ordinary:string[];special:string[];preferred:string[][];regions:string[][];
  bonuses:['health'|'cells',number][];
  disciplines:(Discipline&{threshold:number})[];
  relics:[string,string,string][];combos:[string[],string][];
  qualities:string[];compatible:Record<string,string[]>;mutations:Record<string,[string,string,number,string]>;
}

// A single, in-memory expedition. A new map selected by hand starts clean.
// No campaign data is read from the URL or the player's existing save.
export class Journey{
  home?:Legacy;
  free?:true;
  freeArrivalHp?:number;
  scrolls:[number,number,number]=[0,0,0];
  damage=0;
  maxFlasks=0;
  blackSunAmmo?:number;
  reset(){
    this.blackSunAmmo=undefined;
    this.cells=this.maxHp=this.quiet=this.damage=this.maxFlasks=0;this.scrolls=[0,0,0];
    this.ranks={};this.gear=undefined;this.completed.clear();
    this.mutations=[];this.recent=[];this.special=[];this.choices.length=0;
    for(const k of Object.keys(this.benefits))delete this.benefits[k];
    if(this.home){
      this.home.spoken=[];this.home.heard=[];this.home.gifts=[];
    }
  }
  cells=0;
  fragments=0;
  maxHp=0;
  ranks:NonNullable<CombatModifiers['ranks']>={};
  readonly altars=new Set<number>();
  readonly restored=new Set<string>();
  readonly records=new Set<number>();
  readonly guardians=new Set<number>();
  readonly memorials=new Set<number>();
  readonly deliveries=new Set<string>();
  readonly aid=new Set<string>();
  readonly discoveries=new Set<string>();
  readonly owned=new Set<string>();
  readonly equipped=new Set<string>();
  readonly trust:Record<string,number>={};
  readonly benefits:Record<string,number>={};
  readonly choices:{kind:string;biome:number;choice:number}[]=[];
  readonly completed=new Set<number>();
  recent:string[]=[];
  special:string[]=[];
  quiet=0;
  spring=false;
  mutations:string[]=[];
  gear?:CombatModifiers['gear'];
  constructor(readonly data:Campaign){}

  relic(key:string){
    if(this.equipped.delete(key))return '';
    if(!this.owned.has(key))return 'Encara no has descobert aquesta relíquia.';
    if(this.equipped.size>=2)return 'Pots equipar dues relíquies. Treu-ne una abans de continuar.';
    this.equipped.add(key);return '';
  }
  get radius(){return !this.equipped.has('compass')?14:this.equipped.has('traveler')?21:18}
  take(key:string){
    const value=this.benefits[key]??0;
    delete this.benefits[key];
    return value;
  }
  offer(seed:number,id:number,base:Discipline[]){
    const extra=this.data.disciplines.filter(x=>this.altars.size>=x.threshold);
    return extra.length?[base[0],extra[(seed+id)%extra.length]]:base;
  }
}

/** Match encounter_context.schedule followed by vortex_encounters.schedule.
 * The replacement keeps the position and prop of the original encounter.
 * Neither stream consumes terrain draws. */
export function schedule(seed:number,id:number,journey:Journey,spots:Point[],candidates:Point[],ambient:Feature[]){
  const data=journey.data,rng=new WorldRandom(seed*1051+id*7151+96);
  if(!spots.length&&journey.quiet>=2){
    const p=rng.shuffle(candidates.slice()).find(([x,y])=>ambient.every(o=>Math.abs(x-o.x)>200||Math.abs(y-o.y)>110));
    if(p)spots.push(p);
  }
  const events:Feature[]=[];
  const prior=journey.choices.filter(c=>!c.kind.startsWith('v2:')).slice(-5).map(c=>c.kind);
  for(const [x,y] of spots){
    const all=data.ordinary.filter(k=>!events.some(e=>e.kind===k));
    const fresh=all.filter(k=>!journey.recent.slice(-3).includes(k));
    const [kind]=rng.weighted((fresh.length?fresh:all).map(k=>
      [k,(data.preferred[id].includes(k)?5:1)*(prior.includes(k)?.3:1)] as [string,number]));
    const scene=data.scenes[kind];
    events.push({key:kind+':0',kind,name:scene.title,prop:scene.prop!,effect:'event',x,y});
  }
  journey.quiet=events.length?0:Math.min(2,journey.quiet+1);
  journey.recent=[...journey.recent,...events.map(o=>o.kind)].slice(-6);
  const next=new WorldRandom(seed*65537+id*953+101);
  if(events.length&&next.random()<=.64){
    const o=next.choice(events);
    const all=data.special.filter(k=>!journey.special.slice(-3).includes(k));
    const [k]=next.weighted(all.map(k=>
      [k,(data.regions[id].includes(k)?4:1)*(journey.discoveries.has(k)?.6:1)] as [string,number]));
    o.kind='v2:'+k;o.key=o.kind+':0';o.name=data.scenes[o.kind].title;
    journey.special=[...journey.special,k].slice(-5);
  }
  return events;
}
