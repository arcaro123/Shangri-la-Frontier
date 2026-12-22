import type {JournalEntry} from '../animations/library';

const KEY='vortex.phaser.free-bestiary.v1';
export type BestiaryRecord=Record<string,number>;
export const beastKey=(sheet:string)=>'Beast_'+sheet;

export function freeBestiary(storage?:Pick<Storage,'getItem'|'setItem'>){
  const found:BestiaryRecord=Object.create(null);
  try{
    const raw=(storage??localStorage).getItem(KEY);
    if(raw&&raw.length<4000){
      const entries=JSON.parse(raw);
      if(entries&&typeof entries==='object'&&!Array.isArray(entries)){
        for(const [key,value] of Object.entries(entries)){
          if(/^[A-Za-z0-9_]{1,48}$/.test(key)&&Number.isSafeInteger(value)&&Number(value)>0)found[key]=Number(value);
        }
      }
    }
  }catch{/* storage can be disabled or stale */}
  return found;
}

export function recordFree(key:string,storage?:Pick<Storage,'getItem'|'setItem'>){
  if(!/^[A-Za-z0-9_]{1,48}$/.test(key))return;
  try{
    const data=freeBestiary(storage);
    data[key]=Math.min(99999,(data[key]??0)+1);
    (storage??localStorage).setItem(KEY,JSON.stringify(data));
  }catch{/* never block a kill for the journal */}
}

export function fought(entries:JournalEntry[],defeated:BestiaryRecord){
  const unique=new Map<string,number>();
  for(const entry of entries)unique.set(entry.sheet,(unique.get(entry.sheet)??0)+1);
  return entries.filter(entry=>{
    const tracked=entry.boss?entry.id:beastKey(entry.sheet);
    // A legacy save stored only a sprite sheet; when two fighters share that
    // sheet it cannot prove which one was defeated.
    return (defeated[tracked]??0)>0||unique.get(entry.sheet)===1&&(defeated[entry.sheet]??0)>0;
  });
}
