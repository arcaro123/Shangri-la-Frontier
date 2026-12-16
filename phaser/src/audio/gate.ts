import type {AudioSpec} from '../core/types';
// Exact native two-channel admission rule, using the original OGG files.
// No effect queue and no overlapping background tracks.
export class CueGate{
  last=new Map<string,number>();groupLast=new Map<string,number>();
  active:{name:string;priority:number;start:number;until:number}|null=null;
  constructor(readonly spec:AudioSpec){}
  admit(name:string,now:number){
    const e=this.spec.events[name];if(!e)return false;
    if(this.active&&now>=this.active.until)this.active=null;
    if(now-(this.last.get(name)??-100)<e.cooldown||now-(this.groupLast.get(e.group)??-100)<e.gap)return false;
    if(this.active){
      const old=this.spec.events[this.active.name];
      const min=e.group==='impact'&&old.group==='attack'?.018:.045;
      if(name===this.active.name||e.priority<=this.active.priority||now-this.active.start<min)return false;
    }return true
  }
  commit(name:string,now:number,duration:number){
    const e=this.spec.events[name];this.last.set(name,now);this.groupLast.set(e.group,now);
    this.active={name,priority:e.priority,start:now,until:now+Math.max(.12,duration)+.045}
  }
}
