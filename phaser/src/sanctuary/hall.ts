import type Phaser from 'phaser';
import {imageURL} from '../core/fixture';
import type {Legacy} from '../narrative/history';
import {clamp} from '../core/types';
import type {Expedition} from '../world/expedition';
import {keyName} from '../ui/preferences';
import {guildMenu} from './menu';
import {residentSilhouette} from './resident-art';

export function loadHall(scene:Phaser.Scene,h:Legacy){
  for(const [id] of h.book.bays){
    const stage=h.restoration;
    const name='home/'+id+'-'+stage;
    scene.load.image(name,imageURL(name));
  }
  for(const key of Object.keys(h.book.people))
    scene.load.spritesheet(key,imageURL('home/'+key),{frameWidth:84,frameHeight:88});
}

const services:Record<string,string>={tutorial:'Guia',play:'Comença una expedició',options:'Opcions',quit:'Menú',forge:'Forja',armory:'Armeria',classes:'Classes',paths:'Camins'};
export class Hall{
  left=0;top=784;
  readonly h:Legacy;
  private loading=-1;
  private labels:Phaser.GameObjects.Text[]=[];
  private rooms:Phaser.GameObjects.Image[]=[];
  private actors:Record<string,Phaser.GameObjects.Sprite>={};
  private marks:Phaser.GameObjects.Text[]=[];
  private kit:Phaser.GameObjects.Graphics;
  constructor(readonly scene:Phaser.Scene,readonly run:Expedition,readonly travel:(url:string)=>void,readonly options:()=>void){
    const h=this.h=run.journey!.home!;
    this.kit=scene.add.graphics().setDepth(.96);
    const label=(x:number,y:number,text:string,size=14)=>scene.add.text(x,y,text,{fontFamily:'sans-serif',fontSize:size+'px',color:'#ffe5ae',
      fontStyle:'bold',backgroundColor:'#101720e0',padding:{x:10,y:5}}).setResolution(1.5).setOrigin(.5,0).setScale(2/3).setDepth(10);
    for(const [id,col] of h.book.bays){
      this.rooms.push(scene.add.image(col*32+16-240,this.top,'home/'+id+'-'+h.restoration).setOrigin(0));
    }
    for(const [id,p] of Object.entries(h.book.people)){
      this.actors[id]=scene.add.sprite(...p.position,id,0).setOrigin(.5,1).setDepth(1).setScale(1.1);
    }
    for(const [id,x,y] of h.book.fixtures)this.marks.push(label(x,y-98,services[id],13));
    this.labels=[label(0,0,'',16),label(0,0,'',15),label(0,0,'',13)];
    this.draw(run.r.start[0]);
  }
  near(){
    const x=this.run.arena.p.cx;
    for(const [id,s] of Object.entries(this.actors))if(s.visible&&Math.abs(x-s.x)<75)return id;
    return this.h.book.fixtures.find(([,cx])=>Math.abs(x-cx)<65)?.[0];
  }
  draw(px:number){
    const {h,scene,run}=this,t=run.arena.ticks/60;
    const left=this.left=Math.round(clamp(px-320,208,4848));
    scene.cameras.main.centerOn(left+320,this.top+180);
    let place='';
    if(this.loading!==h.restoration){
      this.loading=h.restoration;
      for(const [room] of h.book.bays){
        const name='home/'+room+'-'+h.restoration;
        if(!scene.textures.exists(name))scene.load.image(name,imageURL(name));
      }
      if(scene.load.list.size)scene.load.start();
    }
    h.book.bays.forEach(([id,col],i)=>{
      const key='home/'+id+'-'+h.restoration;
      if(this.rooms[i].texture.key!==key&&scene.textures.exists(key))this.rooms[i].setTexture(key);
      if(Math.abs(col*32+16-px)<=240)place=h.book.titles[id];
    });
    this.marks.forEach(m=>m.setAlpha(Math.abs(px-m.x)<65?1:.72));
    this.kit.clear();
    for(const [id,s] of Object.entries(this.actors)){
      const [x,y]=h.book.people[id].position;
      s.setVisible(h.residents(id)&&x>left-90&&x<left+730);
      if(!s.visible)continue;
      const phase=t+x/120,walking=Math.cos(phase)>.35,near=Math.abs(x-px)<90;
      const row=near?5:walking?1:id==='bram'||id==='iora'||id==='tarek'?3:0;
      const frame=Math.floor(phase*7)%8,flip=near?px<x:Math.cos(phase)<0;
      const at=x+Math.round(Math.sin(phase)*16);
      s.setPosition(at,y+4).setFlipX(flip).setFrame(row*8+frame);
      residentSilhouette(this.kit,id,at,y+4,flip,row===1?frame:0);
    }
    const key=this.near(),person=h.book.people[key??''];
    const hints=['Santuari   ·   '+(place||'Galeria')+'   ·   '+run.journey!.fragments+' fragments',
      key?'G    '+(person?'Parla amb '+person.name:services[key]):keyName('KeyQ')+'   Serveis del santuari',
      keyName('KeyP')+'   Expedició     ·     '+keyName('KeyQ')+'   Serveis     ·     Esc   Opcions'];
    this.labels.forEach((v,i)=>{if(v.text!==hints[i])v.setText(hints[i]);v.setPosition(left+320,this.top+[53,284,78][i])});
  }
  openMap(close:()=>void,id='play'){
    const action=({classes:'play',paths:'forge',armory:'forge'} as Record<string,string>)[id]??id;
    if(action==='options'||action==='quit'){this.options();return}
    guildMenu(this.run,action,this.travel,close,this.options);
  }
  exit(close:()=>void){close()}
}
