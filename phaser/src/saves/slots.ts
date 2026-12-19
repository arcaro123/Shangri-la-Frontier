import {assetURL} from '../core/assets';
import {loadFixture} from '../core/fixture';
import type {Fixture} from '../core/types';
import type {Journey} from '../campaign/journey';
import type {Expedition} from '../world/expedition';
import type {Chart} from '../ui/chart';
import type {Resources} from './migrate';
import {snapshot,check,readJSON,type Snapshot,type Checkpoint} from './snapshot';

const root='vortex.phaser.campaign.v1';
export const slot={active:root,backup:root+'.previous',protected:root+'.before-import'};
export interface StoragePort{getItem:(key:string)=>string|null;setItem:(key:string,value:string)=>void}
function browserStore(){
  try{return window.localStorage}catch{return null}
}
export async function resources(base?:Fixture):Promise<Resources>{
  const asset=async (key:string)=>{
    const res=await fetch(assetURL(key+'.json'));
    if(!res.ok)throw Error('No s’ha pogut carregar '+key);
    return res.json();
  };
  const [f,rules,book]=await Promise.all([base??loadFixture(),asset('world/rules'),asset('home/home')]);
  return {f,rules,book,data:rules.campaign};
}

export class Slots{
  private current:string|null;
  private store:StoragePort|null;
  constructor(readonly catalog:Resources,store:StoragePort|null=browserStore()){
    this.store=store;this.current=null;
    try{this.current=this.get(slot.active)}catch{this.store=null}
  }
  get(name:string){return this.store?.getItem(name)??null}
  read(name=slot.active){
    const raw=this.get(name);
    if(raw===null)return;
    return check(readJSON(raw),this.catalog);
  }
  write(value:Snapshot,manual=false){
    const raw=JSON.stringify(check(value,this.catalog));
    if(raw.length>2_000_000)throw Error('La partida és massa gran.');
    const db=this.store;
    if(!db)throw Error('Aquest navegador no permet desar. Exporta una còpia.');
    const prior=this.get(slot.active);
    if(prior!==this.current)throw Error('Una altra pestanya ha canviat la partida. Exporta una còpia abans de recarregar.');
    if(prior===raw)return;
    // The active key is replaced last. setItem is atomic even on quota failure.
    if(prior!==null){
      if(manual)db.setItem(slot.protected,prior);
      else db.setItem(slot.backup,prior);
    }
    db.setItem(slot.active,raw);
    this.current=raw;
  }
}
export function hasSave(){try{return !!browserStore()?.getItem(slot.active)}catch{return false}}
export class Session{
  checkpoint?:Checkpoint;
  error='';
  stopped=false;
  constructor(readonly slots:Slots){}
  save(j:Journey,g?:Expedition,map?:Chart){
    if(this.stopped||this.checkpoint||!j.home?.intro||g&&j.completed.has(g.r.id))return;
    try{this.slots.write(snapshot(j,g,map));this.error=''}
    catch(e){
      this.error=e instanceof Error&&e.name==='Error'?e.message:'No s’ha pogut desar. Exporta una còpia des de la pausa.';
      g?.say(this.error,5);
    }
  }
}
export const sessions=new WeakMap<Journey,Session>();
