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
const freeRoot='vortex.phaser.free.v1';
export const freeSlot={active:freeRoot,backup:freeRoot+'.previous',protected:freeRoot+'.before-import'};
export interface StoragePort{getItem:(key:string)=>string|null;setItem:(key:string,value:string)=>void;removeItem?:(key:string)=>void}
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
  constructor(readonly catalog:Resources,store:StoragePort|null=browserStore(),readonly names=slot){
    this.store=store;this.current=null;
    try{this.current=this.get(this.names.active)}catch{this.store=null}
  }
  get(name:string){return this.store?.getItem(name)??null}
  read(name=this.names.active){
    const raw=this.get(name);
    if(raw===null)return;
    const checked=check(readJSON(raw),this.catalog);
    if(!!checked.free!==(this.names.active===freeSlot.active))throw Error('Aquest desament és d’un altre mode.');
    return checked;
  }
  write(value:Snapshot,manual=false){
    if(!!value.free!==(this.names.active===freeSlot.active))throw Error('Aquest desament és d’un altre mode.');
    const raw=JSON.stringify(check(value,this.catalog));
    if(raw.length>2_000_000)throw Error('La partida és massa gran.');
    const db=this.store;
    if(!db)throw Error('El navegador no permet desar la partida.');
    const prior=this.get(this.names.active);
    if(prior!==this.current)throw Error('Una altra pestanya ha canviat la partida. Tanca les altres pestanyes i recarrega aquesta.');
    if(prior===raw)return;
    // The active key is replaced last. setItem is atomic even on quota failure.
    if(prior!==null){
      if(manual)db.setItem(this.names.protected,prior);
      else{
        // A full browser store must not block an active save that still fits.
        // Do not replace a usable backup with a corrupt active slot during recovery.
        let valid=true;
        try{check(readJSON(prior),this.catalog)}catch{valid=false}
        if(valid)try{db.setItem(this.names.backup,prior)}catch(e){if(!isQuota(e))throw e}
      }
    }
    db.setItem(this.names.active,raw);
    this.current=raw;
  }
  clearFree(){
    const db=this.store;
    if(this.names.active!==freeSlot.active||!db?.removeItem||this.get(this.names.active)!==this.current)return false;
    for(const key of Object.values(this.names).reverse())db.removeItem(key);
    this.current=null;
    return true;
  }
}
export function hasSave(){try{return !!browserStore()?.getItem(slot.active)}catch{return false}}
export function hasExpeditionSave(){
  try{return [freeSlot.active,freeSlot.backup].some(key=>!!browserStore()?.getItem(key))}catch{return false}
}
export function clearFreeSave(){
  try{
    const db=browserStore();
    if(!db)return false;
    for(const key of Object.values(freeSlot).reverse())db.removeItem(key);
    return true;
  }catch{return false}
}
function isQuota(error:unknown){return error instanceof DOMException&&error.name==='QuotaExceededError'}
export class Session{
  checkpoint?:Checkpoint;
  error='';
  stopped=false;
  constructor(readonly slots:Slots){}
  save(j:Journey,g?:Expedition,map?:Chart){
    if(this.stopped||this.checkpoint||!j.home?.intro||g&&j.completed.has(g.r.id))return;
    this.write(()=>snapshot(j,g,map),g);
  }
  /** Called before the next scene opens, so a refresh during the cut cannot
   * undo the victory over the King or send the player into an older map. */
  stage(j:Journey,s:Snapshot,g?:Expedition){
    j.cells=s.cells;j.fragments=s.fragments;j.maxHp=s.maxHp;j.ranks=s.ranks;j.gear=s.gear;j.maxFlasks=s.run?.maxFlasks??j.maxFlasks;
    this.write(()=>s,g);
    this.checkpoint=s.run;
  }
  private write(state:()=>Snapshot,g?:Expedition){
    try{this.slots.write(state());this.error=''}
    catch(e){
      this.error=isQuota(e)?'No s’ha pogut desar: el navegador no té espai.':
        e instanceof Error&&e.name==='Error'?e.message:'No s’ha pogut desar. Es conserva l’últim desament.';
      g?.say(this.error,5);
    }
  }
}
export const sessions=new WeakMap<Journey,Session>();
