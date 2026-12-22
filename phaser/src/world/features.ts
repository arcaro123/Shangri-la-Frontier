import {describe,resolveEvent} from '../campaign/events';
import {overlap,type Box} from '../core/types';
import type {Attack} from '../combat/attack';
import type {Feature} from './region';
import type {Expedition} from './expedition';

const interactive=new Set(['map','cart','generator','wave','protect','heal','rift','guard','seal','bell','event']);
const breakable=new Set(['break','break3','alarm']);
const {abs,min}=Math;
export type FieldObject=Feature&{done:boolean;restored:boolean;elapsed:number;hits:number;vx:number};

export class Features{
  readonly objects:FieldObject[];
  readonly reveals:{x:number;y:number;radius:number}[]=[];
  protected=false;
  seal=false;
  fragments=0;
  companion=false;
  choice?:FieldObject;
  constructor(private run:Expedition){
    this.objects=(run.r.features??[]).map(o=>({...o,done:false,restored:false,elapsed:0,hits:0,vx:0}));
    const j=run.journey;
    if(j){
      this.fragments=j.fragments;
      for(const o of this.objects){
        if(o.choices)o.choices=j.offer(run.r.seed,run.r.id,o.choices);
        if(o.ruin&&j.restored.has(o.kind))o.restored=true;
      }
      for(const o of run.r.events??[]){
        const event=describe(j,o.kind,run.r.id);
        this.objects.push({...o,name:event.title,event,done:false,restored:false,elapsed:0,hits:0,vx:0});
      }
    }
    this.bind();
  }
  bind(){this.run.arena.hitFeature=(box,attack)=>this.hit(box,attack)}
  private enemies(o:FieldObject){
    const a=this.run.arena;
    return a.enemies.filter(e=>!e.dead&&!e.passive&&abs(e.cx-o.x)<160&&abs(e.cy-o.y)<100&&a.tiles.clear(o.x,o.y-24,e.cx,e.cy));
  }
  private alert(o:FieldObject){
    const a=this.run.arena;
    for(const e of a.enemies)if(!e.dead&&abs(e.cx-o.x)<440&&abs(e.cy-o.y)<150){
      e.alertAt(a.p.cx);
    }
  }
  private reveal(o:FieldObject,radius:number){this.reveals.push({x:o.x,y:o.y,radius})}
  near(){
    const a=this.run.arena,p=a.p;
    return this.objects.find(o=>!o.done&&interactive.has(o.effect)&&abs(p.cx-o.x)<60&&abs(p.cy-o.y+24)<65&&a.tiles.clear(p.cx,p.cy,o.x,o.y-24));
  }
  use(){
    const o=this.near();
    if(!o)return false;
    const g=this.run,a=g.arena,p=a.p;
    let message=o.name;
    switch(o.effect){
      case 'event':this.choice=o;return true;
      case 'cart':{
        const other=this.objects.find(k=>k!==o&&k.kind==='cart');
        if(!other)return false;
        g.setPosition([other.x,other.y]);g.say('Vagoneta · Has arribat a l’altra parada');return true;
      }
      case 'map':
        this.reveal(o,18);message='Una inscripció del passat il·lumina el camí.';
        if(o.kind==='monolith'&&this.objects.filter(m=>m.kind==='monolith'&&m.done).length===2){
          g.cells+=30;message='Tres monòlits activats · +30 brases';
        }
        break;
      case 'generator':{
        const list=g.pitfalls.traps;
        for(let i=list.length-1;i>=0;i--){
          if(abs(list[i].x-o.x)<350&&abs(list[i].y-o.y)<100)list.splice(i,1);
        }
        message='Generador aturat · Trampes properes desactivades';break;
      }
      case 'wave':
        for(const e of this.enemies(o))a.hit(e,14,0,0,['magic']);
        a.impact(o.x,o.y-24);break;
      case 'protect':this.protected=true;message='Arrels vives · Protecció contra la bassa tòxica';break;
      case 'heal':p.hp=min(p.maxHp,p.hp+p.maxHp*.12);message='Eco del passat · Vida recuperada';break;
      case 'seal':this.seal=true;message='Segell del tron · Els guardians perden un 12 % de vida';break;
      case 'rift':g.cells+=18;message+=' · +18 brases';break;
      case 'guard':
        if(this.enemies(o).length){g.say('Encara hi ha guardians a prop.');return false}
        g.cells+=20;message+=' · +20 brases';break;
      case 'bell':this.reveal(o,18);this.alert(o);break;
    }
    o.done=true;g.say(message);a.cues.push('pickup');return true;
  }
  resolve(index:0|1|2):string{
    const g=this.run,p=g.arena.p,o=this.choice;
    if(index===2||!o||o.done){this.choice=undefined;return ''}
    if(o.event){
      const error=resolveEvent(g,o,index,this.enemies(o).length>0);
      if(error)return error;
    }else if(o.ruin){
      if(this.enemies(o).length)return 'Encara hi ha enemics a prop.';
      if(index===1){
        if(o.restored)return 'Ja has restaurat aquest testimoni.';
        if(g.cells<o.ruin.cost)return 'No tens prou brases per restaurar aquest lloc.';
        g.cells-=o.ruin.cost;this.fragments++;o.restored=true;g.journey?.restored.add(o.kind);
        if(o.kind==='glasshouse')p.hp=min(p.maxHp,p.hp+p.maxHp*.25);
        else this.reveal(o,o.kind==='routes'?22:o.kind==='observatory'?18:12);
        g.say('Testimoni restaurat · +1 fragment');
      }else{this.reveal(o,8);g.say(o.ruin.lore,6)}
    }else if(o.choices){
      if(this.enemies(o).length)return 'Encara hi ha enemics a prop.';
      const choice=o.choices[index],mods=g.f.modifiers??={};
      g.journey?.altars.add(g.r.id);
      const old=mods.ranks?.[choice.id]??0,rank=min(3,old+1);
      mods.ranks={...mods.ranks,[choice.id]:rank};
      if(choice.id==='ritme'||choice.id==='flux')g.arena.skills.modifiers[choice.id]=rank;
      if(old>=3){g.cells+=25;g.say('Rang màxim · +25 brases')}
      else g.say(choice.name+' · Rang '+rank+' · '+choice.text,4);
    }
    this.choice=undefined;o.done=true;g.arena.cues.push('pickup');return '';
  }
  private hit(box:Box,attack:Attack){
    const g=this.run,a=g.arena;
    for(const o of this.objects){
      if(o.done||!breakable.has(o.effect)||attack.hit.has(o.key))continue;
      if(!overlap(box,{x:o.x-16,y:o.y-45,w:32,h:45})||!a.tiles.clear(a.p.cx,a.p.cy,o.x,o.y-18))continue;
      attack.hit.add(o.key);o.hits++;a.impact(o.x,o.y-18);
      if(o.hits<(o.effect==='break3'?3:1))continue;
      o.done=true;
      if(o.effect!=='alarm'){g.cells+=12;g.say(o.name+' · +12 brases')}
      else g.say('Alarma desactivada');
    }
  }
  step(dt:number){
    const g=this.run,a=g.arena,p=a.p;
    for(const o of this.objects){
      if(o.done||p.hp<=0||abs(p.cx-o.x)>=85||abs(p.cy-o.y+24)>=65)continue;
      switch(o.effect){
        case 'fungus':{
          const heal=Math.max(0,min(dt,10-o.elapsed));
          o.elapsed=min(10,o.elapsed+dt);
          p.hp=min(p.maxHp,p.hp+p.maxHp*.012*heal);
          if(dt>heal)p.damage(p.maxHp*.035/12,o.x);
          if(heal>0&&o.elapsed===10)g.say('Els fongs s’han tornat vermells.');
          break;
        }
        case 'pool':case 'water':
          p.vx*=Math.max(0,1-dt*3);
          if(o.effect==='pool'&&!this.protected)p.damage(.35,o.x);
          break;
        case 'ice':if(p.ground)p.vx=o.vx=p.vx*.6+o.vx*.4;break;
        case 'plant':case 'icicle':case 'alarm':
          o.elapsed+=dt;
          if(o.elapsed>=1.2){
            o.done=true;
            if(o.effect==='alarm')this.alert(o);
            else p.damage(.7,o.x);
          }
          break;
        case 'jump':if(p.vy<0)p.vy-=70*dt;break;
      }
    }
  }
}
