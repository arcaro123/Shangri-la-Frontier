import type {Journey} from '../campaign/journey';
import type {Point,Region} from '../world/region';

type Person={name:string;color:number[];advice:string[];story:string[];voice:[string,string];position:Point};
export interface Book{
  bays:[string,number,number,string|null][];titles:Record<string,string>;people:Record<string,Person>;
  chapters:[string,string,string,number,[string,string,string][],number[]][];
  decisions:Record<string,[string,string,string,[string,string],[string,string]]>;
  endings:Record<string,[string,string[]]>;
  quests:[string,string,number[],number,string,string[]][];
  trials:[string,number,number,string][];links:number[][];
  descriptions:Record<string,string>;paths:Record<string,[string,string,string][]>;
  projects:Record<string,[string,string,number,string,string,string]>;
  books:Record<string,{name:string;effect:string;parent:number;xp:number;cost:number}[]>;
  start:Point;grid:string[];fixtures:[string,number,number][];
}
export const initialWeapons=['espasa','daga','maca','escut','arc','fuet','bacul_foc','daga_llancadissa'];
// The painted first bay starts right of the invisible outer collision
// wall in the legacy map. Align its doorway jamb and the walking boundary.
export const sanctuaryWallColumn=9;

export class Legacy{
  intro=false;
  restoration=0;
  seed=31749;
  role='espadatxi';
  trial=0;
  fracture=0;
  unlockedFracture=0;
  wins=0;
  attempts=0;
  kills=0;
  defeats=0;
  found:number[]=[];
  trials:number[]=[];
  fractureAwards:number[]=[];
  shards:string[]=[];
  claims:string[]=[];
  projects:string[]=[];
  endings:string[]=[];
  unlocked=initialWeapons.slice();
  guardianVictories:Record<string,number>={};
  emberReserve=0;
  mastery:Record<string,number>={};
  engravings:Record<string,string[]>={};
  branches:Record<string,string[]>={};
  paths:Record<string,string>={};
  decisions:Record<string,number>={};
  changed:Record<string,number>={};
  stories:Record<string,number>={};
  /** Dialogue cooldowns: at most one consequence of each kind per expedition. */
  social:Record<string,number>={};
  spoken:string[]=[];
  heard:string[]=[];
  gifts:string[]=[];
  defeated:Record<string,number>={};
  constructor(readonly book:Book){}
  get rank(){return Math.min(3,1+Math.floor(this.claims.length/2))}
  canPlay(index:number){return index===0||this.wins>0&&(index===1||index===2&&this.trials.includes(1)&&this.claims.length>=3)}
  claim(j:Journey,id:string){
    const q=this.book.quests.find(q=>q[0]===id);
    if(!q||this.claims.includes(id)||!q[2].every(n=>this.found.includes(n)))return false;
    this.claims.push(id);j.fragments+=q[3];return true;
  }
  links(j:Journey){return this.book.links.filter(group=>group.every(id=>j.records.has(id))).length}
  record(j:Journey,id:number){
    if(j.records.has(id))return 0;
    const before=this.links(j);j.records.add(id);
    return 1+this.links(j)-before;
  }
  residents(id:string){
    if(id==='luma')return this.restoration>=1;
    if(id==='orun')return this.restoration>=2;
    return !!this.book.people[id];
  }
  eligible(j:Journey,id:string){
    if((j.trust[id]??0)<0||!this.residents(id))return false;
    return ({iora:j.records.size>=2,bram:this.restoration>=2,orun:this.links(j)>=2,luma:j.spring,neri:j.guardians.size>=2} as Record<string,boolean>)[id]??false;
  }
  choose(j:Journey,id:string,index:0|1){
    if(!this.eligible(j,id)||this.decisions[id]===index||this.changed[id]===this.wins)return false;
    this.decisions[id]=index;this.changed[id]=this.wins;
    j.trust[id]=Math.min(10,(j.trust[id]??0)+2);return true;
  }
  greet(j:Journey,id:string){
    const p=this.book.people[id];
    if(!this.spoken.includes(id)){
      this.spoken.push(id);j.trust[id]=Math.min(10,(j.trust[id]??0)+1);
    }
    const trust=j.trust[id]??0;
    return trust<0?p.voice[0]:trust>=4?p.voice[1]:p.advice[this.attempts%p.advice.length];
  }
  listen(j:Journey,id:string){
    const n=this.stories[id]??0;
    if(n>=this.book.people[id].story.length||this.heard.includes(id)||(j.trust[id]??0)<n*2)return '';
    this.stories[id]=n+1;this.heard.push(id);return this.book.people[id].story[n];
  }
  ending(j:Journey){
    const list=Object.values(this.decisions),share=list.filter(v=>v===0).length,preserve=list.length-share,links=this.links(j);
    if(j.records.size===8&&links===3&&[1,4,7].every(id=>j.guardians.has(id))&&this.restoration===3&&
      j.spring&&j.memorials.size>=2&&list.length===5&&share>=2&&preserve>=2)return 'complete';
    if(preserve>=2&&links>=2&&j.memorials.size)return 'secret';
    if(share>=2&&this.restoration>=2&&j.deliveries.size)return 'alternative';
    return 'main';
  }
  win(j:Journey){
    const ending=this.ending(j);
    if(!j.completed.has(5)){
      j.completed.add(5);this.wins++;this.unlockedFracture=Math.min(5,Math.max(this.unlockedFracture,this.fracture+1));
      if(!this.endings.includes(ending))this.endings.push(ending);
      if(!this.trials.includes(this.trial))this.trials.push(this.trial);
      if(!this.fractureAwards.includes(this.fracture)){this.fractureAwards.push(this.fracture);j.fragments+=2+2*this.fracture}
      j.fragments+=this.book.trials[this.trial][2];
    }
    return ending;
  }
  finishAtSanctuary(j:Journey,fragments:number){
    j.fragments=fragments;
    const ending=this.win(j);
    j.reset();
    return ending;
  }
  region():Region{
    const {start}=this.book;
    const grid=this.book.grid.map(row=>'#'.repeat(sanctuaryWallColumn)+row.slice(sanctuaryWallColumn));
    return {id:-1,name:'Santuari',theme:'hall',w:grid[0].length,h:grid.length,seed:this.seed,grid,
      start,portal:start,next:[],main:['start','hall'],points:{start:[16,33],hall:[28,33]},edges:[],
      objects:[],enemies:[],torches:[],decor:[],lifts:[],secrets:[]};
  }
}
