import type {Action,Input} from './types';

/** A keyboard key or mouse button owns its own hold, even for shared actions. */
export class CombatInput {
  private readonly sources=new Map<string,Action>();
  private readonly counts=new Map<Action,number>();
  private readonly edges=new Set<Action>();

  press(source:string,action:Action){
    if(this.sources.has(source))return;
    this.sources.set(source,action);
    const count=this.counts.get(action)??0;
    this.counts.set(action,count+1);
    if(count===0)this.edges.add(action);
  }

  release(source:string){
    const action=this.sources.get(source);
    if(!action)return;
    this.sources.delete(source);
    const count=this.counts.get(action)!;
    if(count===1)this.counts.delete(action);
    else this.counts.set(action,count-1);
  }

  read():Input{
    const input={held:new Set(this.counts.keys()),pressed:new Set(this.edges)};
    this.edges.clear();
    return input;
  }

  clear(){
    this.sources.clear();this.counts.clear();this.edges.clear();
  }
}
