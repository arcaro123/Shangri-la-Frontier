import type {Fixture} from '../core/types';
import {creaturePose,creatureAlpha,type CreatureState} from './creature';
import {guardianPose,GuardianFlow,type GuardianState,type GuardianPose} from './guardian';

export interface JournalEntry {
  id:string; title:string; family:string; sheet:string; boss:boolean;
  origin:string; behaviour:string; note:string;
  material?:[number,number,number]; size?:[number,number];
  rare?:{title:string;description:string};
}
export interface MotionLibrary {
  entries:JournalEntry[];
  sheets:Record<string,{width:number;height:number;columns:number;frames:number}>;
  ascension:string[];
  windup:Record<string,number>;active:Record<string,number>;
}
export type Edition={label:string;prefix:string;phase?:number;rare?:boolean};

export function editions(lib:MotionLibrary,entry:JournalEntry):Edition[]{
  if(entry.size)return [1,2,3].map(phase=>({label:'Fase '+phase,prefix:'',phase}));
  const choices:Edition[]=[{label:'Original',prefix:''}];
  if(!entry.boss){
    if(entry.rare)choices.push({label:entry.rare.title,prefix:'rare_',rare:true});
    lib.ascension.forEach((label,i)=>choices.push({label,prefix:i+'_'}));
  }
  return choices;
}

export function sheetKey(lib:MotionLibrary,e:JournalEntry,edition:Edition,role:string){
  const prefix=edition.phase?e.sheet+'_'+edition.phase:edition.prefix+e.sheet;
  const stem=prefix+'_'+role;
  // Share the arena's existing files instead of publishing them twice.
  const key=lib.sheets[stem]?stem:'motion/'+stem;
  if(!lib.sheets[key])throw Error('Falta el full '+stem);
  return key;
}

export function sequences(e:JournalEntry,edition:Edition){
  const choices:Record<string,string>={idle:'Repòs',walk:'Moviment',attack:'Atac'};
  if(e.size)Object.assign(choices,{alternate:'Segon atac',flight:'Vol',phase:'Canvi de fase'});
  else if(e.sheet==='mage')choices.special='Teletransport';
  else if(e.sheet==='ogre')choices.special='Salt';
  else if(e.sheet==='minotaur')choices.special='Atordiment';
  else if(e.sheet==='skeleton')choices.special='Reanimació';
  if(edition.rare&&e.sheet==='mage')choices.rare='Curació';
  if(edition.rare&&e.sheet==='archer')choices.rare='Retirada';
  choices.hurt='Impacte';choices.death='Derrota';
  return choices;
}

/**
 * Short, deterministic demonstrations for the journal. Build only the selected
 * sequence at 60 Hz. These inputs illustrate moves without running the AI,
 * touching the arena clock or consuming gameplay randomness. The selectors are
 * the same functions used in combat. Scrubbing reuses their exact output.
 */
export function sampleSequence(f:Fixture,lib:MotionLibrary,e:JournalEntry,edition:Edition,action:string){
  const n=e.sheet,c=f.clips[n]??{},frames:GuardianPose[]=[],flow=new GuardianFlow();
  type Input=Partial<Omit<GuardianState,'variant'>&CreatureState>;
  function segment(seconds:number,state:string,input:(q:number,left:number,t:number,age:number)=>Input=()=>({})){
    for(let i=0;i<Math.round(60*seconds);i++){
      const time=frames.length/60,age=i/60,timer=seconds-age;
      const base={time,age,state,timer,face:1,visualDuration:seconds,...input(age/seconds,timer,time,age)};
      if(e.boss){
        frames.push(guardianPose(n,c,{...base,variant:action==='alternate',phase:edition.phase},flow));
      }else{
        frames.push({...creaturePose(n,c,base),face:1,alpha:creatureAlpha(n,c,base)});
      }
    }
  }
  const rest=(duration:number)=>segment(duration,'idle');
  if(action==='idle')rest(e.size?7.2:(c.idle/(e.boss?7:8)));
  if(action==='walk')segment(2,'idle',q=>({vx:110,walkPhase:q*2,flightPhase:q*3,flying:n==='bat'}));
  if(action==='death'){
    const duration=e.size?1.8:c.death/14+(n==='archer'?1.25:.5);
    segment(duration,'dead',()=>({dead:true}));rest(.55);
  }
  if(action==='hurt'){
    const length=e.size?.12:.28;
    segment(length,'idle',(_q,flash,time)=>({flash,hurtUntil:time+flash}));
    rest(.55);
  }
  if(action==='attack'||action==='alternate'){
    const windup=lib.windup[n]??.65;
    segment(windup,'windup',(_q,tele)=>({tele,tell:windup,ogreAttack:'swing'}));
    if(e.boss){
      segment(.45,'attack',(_q,swing,_t,age)=>({swing,actionAge:age}));rest(.65);
    }else if(n==='archer'||n==='mage'){
      segment(.42,'idle',(_q,_r,t,age)=>({shotAt:t-age}));rest(.45);
    }else{
      if(n==='slime')segment(.64,'air',q=>({ground:false,vy:960*q-480}));
      else segment(lib.active[n]??.4,n==='bat'?'swoop':n==='minotaur'?'charge':'attack');
      if(!['bat','spider','minotaur'].includes(n))segment(.45,'recover');
      rest(.35);
    }
  }
  if(action==='flight'){
    segment(1.35,'flight',q=>({ground:false,vy:600*q-300,vx:130}));
    segment(.4,'land',(_q,r,t)=>({landUntil:t+r}));rest(.5);
  }
  if(action==='phase'){segment(.95,'phase',(_q,phaseChange)=>({phaseChange}));rest(.55)}
  if(action==='special'){
    if(n==='skeleton')segment(3.5,'bones');
    if(n==='minotaur')segment(1,'dizzy');
    if(n==='mage'){
      segment(.3,'fade',q=>({alpha:Math.floor(255*(1-q))}));
      segment(.3,'appear',q=>({alpha:Math.floor(255*q),fadeIn:true}));
    }
    if(n==='ogre'){
      const tell=e.boss?.53:.72;
      segment(tell,'windup',(_q,tele)=>({ogreAttack:'jump',action:'slam',tele,tell}));
      segment(.7,'leap');segment(e.boss?.60:.28,'land_attack');
    }
    rest(.5);
  }
  if(action==='rare'){
    if(n==='mage')segment(.95,'n3_channel',()=>({variant:'mage'}));
    if(n==='archer')segment(.65,'n3_reposition',()=>({variant:'archer'}));
    rest(.45);
  }
  return frames;
}
