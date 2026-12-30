import type Phaser from 'phaser';
import {imageURL} from '../core/fixture';
import {sanctuaryWallColumn,type Legacy} from '../narrative/history';
import {clamp,overlap,type Box} from '../core/types';
import {contact} from '../combat/attack';
import {brass,ink,stoneMix} from '../rendering/world-material';
import {drawMemoryFragment} from '../rendering/memory-fragment';
import {drawAttackSignal} from '../rendering/attack-signals';
import type {Expedition} from '../world/expedition';
import {keyName} from '../ui/preferences';
import {guildMenu} from './menu';
import {outfits,residentSilhouette,residentWork} from './resident-art';
import {residentJobs,residentProvocation} from './conversation';
import {ResidentTemper,type Move} from './temper';
import {paintSanctuaryWear,sanctuaryWear} from './condition';
import {isStation,stations} from './stations';

export function loadHall(scene:Phaser.Scene,h:Legacy){
  for(const [id] of h.book.bays){
    const stage=h.restoration;
    const name='home/'+id+'-'+stage;
    scene.load.image(name,imageURL(name));
  }
  for(const key of Object.keys(h.book.people))
    scene.load.spritesheet(key,imageURL('home/'+key),{frameWidth:84,frameHeight:88});
}

const service=(id:string)=>isStation(id)?stations[id].sign:id;
export class Hall{
  left=0;top=784;
  readonly h:Legacy;
  private loading=-1;
  private labels:Phaser.GameObjects.Text[]=[];
  private rooms:Phaser.GameObjects.Image[]=[];
  private actors:Record<string,Phaser.GameObjects.Sprite>={};
  private marks:Phaser.GameObjects.Text[]=[];
  private kit:Phaser.GameObjects.Graphics;
  private masonry:Phaser.GameObjects.Graphics;
  private warning:Phaser.GameObjects.Graphics;
  private shardHUD:Phaser.GameObjects.Graphics;
  private readonly temp:Record<string,{temper:ResidentTemper;x:number;y:number;move:Move;face:number}>={};
  private lastTick=-1;
  private readonly wear=new Map<string,ReturnType<typeof sanctuaryWear>>();
  private reminder?:{id:string;until:number;text:string};
  constructor(readonly scene:Phaser.Scene,readonly run:Expedition,readonly travel:(url:string)=>void,readonly options:()=>void){
    const h=this.h=run.journey!.home!;
    this.masonry=scene.add.graphics().setDepth(.05);
    this.kit=scene.add.graphics().setDepth(.96);
    this.warning=scene.add.graphics().setDepth(2.4);
    this.shardHUD=scene.add.graphics().setDepth(11);
    const label=(x:number,y:number,text:string,size=14)=>scene.add.text(x,y,text,{fontFamily:'sans-serif',fontSize:size+'px',color:'#ffe5ae',
      fontStyle:'bold',backgroundColor:'#101720e0',padding:{x:10,y:5}}).setResolution(1.5).setOrigin(.5,0).setScale(2/3).setDepth(10);
    for(const [id,col] of h.book.bays){
      this.rooms.push(scene.add.image(col*32+16-240,this.top,'home/'+id+'-'+h.restoration).setOrigin(0));
    }
    for(const [id,p] of Object.entries(h.book.people)){
      this.actors[id]=scene.add.sprite(...p.position,id,0).setOrigin(.5,1).setDepth(1).setScale(1.1);
      this.temp[id]={temper:new ResidentTemper(),x:p.position[0],y:p.position[1]+4,move:'rest',face:1};
    }
    for(const [id,x,y] of h.book.fixtures)this.marks.push(label(x,y-98,service(id),13));
    this.labels=[label(0,0,'',16),label(0,0,'',15),label(0,0,'',13)];
    const previous=run.arena.hitFeature;
    run.arena.hitFeature=(box,attack)=>{
      previous?.(box,attack);
      for(const [id,d] of Object.entries(this.temp)){
        if(!h.residents(id)||!run.arena.tiles.clear(run.arena.p.cx,run.arena.p.cy,d.x,d.y-32))continue;
        if(contact(attack,box,'resident:'+id,this.body(d)))this.provoke(id);
      }
    };
    this.draw(run.r.start[0]);
  }
  private body(d:{x:number;y:number}):Box{return {x:d.x-18,y:d.y-56,w:36,h:56}}
  private provoke(id:string){
    const a=this.run.arena,d=this.temp[id],change=d.temper.contact(a.ticks);
    if(change==='hold')return;
    if(this.run.journey!.home)residentProvocation(this.run.journey!,id,change==='defend');
    this.reminder={id,until:a.ticks+145,text:change==='warn'?'Abaixa l’arma. No vull lluitar amb tu.':'Fes un pas enrere!'};
  }
  private reactions(){
    const a=this.run.arena,p=a.p;
    if(a.ticks===this.lastTick)return;
    const elapsed=Math.max(1,Math.min(3,a.ticks-this.lastTick));this.lastTick=a.ticks;
    for(const shot of a.shots){
      if(!shot.active||shot.hostile||shot.dmg<=0)continue;
      const shape={x:shot.x-shot.w/2,y:shot.y-shot.h/2,w:shot.w,h:shot.h};
      const found=Object.entries(this.temp).find(([id,d])=>this.h.residents(id)&&overlap(shape,this.body(d)));
      if(found){shot.active=false;this.provoke(found[0])}
    }
    for(const [id,d] of Object.entries(this.temp)){
      if(!this.h.residents(id))continue;
      const [x,y]=this.h.book.people[id].position;
      const delta=Math.abs(d.x-p.cx),vertical=Math.abs(d.y-p.y-p.h);
      const old=d.move;
      d.move=d.temper.step(a.ticks,delta,vertical);
      if(d.move==='strike'){
        const from=d.x;
        if(p.hp>1&&a.tiles.clear(from,d.y-29,p.cx,p.cy)){
          // The resident wards the player off, never kills or removes gear.
          p.damage(Math.min(5,Math.max(1,(p.hp-1)/Math.max(1,a.f.unit))),from);
          p.hp=Math.max(1,p.hp);a.cues.push('hit');
        }
      }
      if(d.move==='chase'){
        d.face=p.cx<d.x?-1:1;
        d.x=clamp(d.x+d.face*elapsed*1.35,x-72,x+72);
      }else if(d.move==='rest'){
        if(old!=='rest')this.reminder={id,until:a.ticks+100,text:'Prou. Deixem-ho aquí.'};
        const shift=x-d.x;d.x+=Math.sign(shift)*Math.min(Math.abs(shift),elapsed*1.15);
      }
      d.y=y+4;
    }
  }
  private residentNearby(id:string){
    const d=this.temp[id],p=this.run.arena.p;
    return !!d&&this.h.residents(id)&&!d.temper.defending&&Math.abs(p.cx-d.x)<72&&Math.abs(p.y+p.h-d.y)<56&&
      this.run.arena.tiles.clear(p.cx,p.cy,d.x,d.y-27);
  }
  near(){
    const p=this.run.arena.p;
    return Object.keys(this.temp).filter(id=>this.residentNearby(id))
      .sort((a,b)=>Math.abs(this.temp[a].x-p.cx)-Math.abs(this.temp[b].x-p.cx))[0]
      ??this.h.book.fixtures.find(([,cx,cy])=>Math.abs(p.cx-cx)<65&&Math.abs(p.y+p.h-cy)<65)?.[0];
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
    const wall=this.masonry.clear();
    h.book.bays.forEach(([id,col,floor],i)=>{
      const key='home/'+id+'-'+h.restoration;
      if(this.rooms[i].texture.key!==key&&scene.textures.exists(key))this.rooms[i].setTexture(key);
      const center=col*32+16,y=floor*32;
      if(Math.abs(center-px)<=240)place=h.book.titles[id];
      if(center>left-210&&center<left+850){
        const stamp=id+'-'+h.restoration;
        if(!this.wear.has(stamp))this.wear.set(stamp,sanctuaryWear(h.book.grid,id,col,floor,h.restoration));
        paintSanctuaryWear(wall,this.wear.get(stamp)!,h.restoration);
      }
      // The room joins rest on their own floor heights rather than on a
      // flat UI strip. Keep the original painted scene visible between them.
      for(const side of [-1,1]){
        const x=center+side*209;
        if(x<left-18||x>left+658||h.book.grid[floor]?.[Math.floor(x/32)]!=='#')continue;
        wall.fillStyle(ink,.55).fillRect(x-13,y-12,26,12);
        for(let j=0;j<5;j++){
          const by=y-19-j*11,bw=j===4?15:11;
          if(h.restoration<2&&(j+floor+side)%5===0)continue;
          const repaired=h.restoration>=2;
          wall.fillStyle(ink,repaired?.7:.52).fillRect(x-8,by,bw+4,10)
            .fillStyle(repaired?0x75796a:0x465052,repaired?.72:.46).fillRect(x-7,by,bw+2,1)
            .fillStyle(brass,repaired?.44:.18).fillRect(x-5,by+1,2,7);
        }
      }
    });
    paintWestWall(wall,this.top,h.book.bays[0][2]*32,h.restoration);
    this.marks.forEach(m=>m.setAlpha(Math.abs(px-m.x)<65?1:.72));
    this.reactions();this.kit.clear();this.warning.clear();
    let task='';
    for(const [id,s] of Object.entries(this.actors)){
      const [x,y]=h.book.people[id].position,d=this.temp[id];
      s.setVisible(h.residents(id)&&d.x>left-90&&d.x<left+730);
      if(!s.visible)continue;
      const rhythm=(t+x/120+Object.keys(this.actors).indexOf(id)*.39)%10;
      const shift=Math.abs(d.x-x),hostile=d.temper.defending,near=this.residentNearby(id);
      const working=!hostile&&!near&&shift<5&&rhythm<6.6;
      const walking=hostile?d.move==='chase':shift>3||!working&&!near&&rhythm>7.5;
      const frame=Math.floor((t+x/100)*(working?8:7))%8;
      const gearSide=id==='neri'||id==='iora'||id==='sira'||id==='tarek'?1:-1;
      const flip=hostile?d.face<0:near?px<d.x:working?gearSide<0:shift>4?x<d.x:rhythm>8.7;
      const row=hostile?(d.move==='preparing'||d.move==='strike'||d.move==='settle'?4:walking?1:0):near?5:working?3:walking?1:0;
      const pace=!working&&!hostile&&!near&&shift<5?Math.sin((rhythm-7.5)*Math.PI/2.5)*14:0;
      const at=Math.round(d.x+(rhythm>7.5?pace:0)+(working?-gearSide*7:0));
      s.setPosition(at,y+4).setFlipX(flip).setFrame(row*8+frame);
      const outfit=outfits[id];
      if(outfit){
        const knob=hostile?0xefa18a:stoneMix(outfit.light,0xffffff,.41);
        s.setTint(0xfff3df,0xfff3df,knob,knob);
      }
      residentWork(this.kit,id,x+gearSide*27,y+4,t*(id==='tarek'||id==='bram'?1.2:.67),working);
      residentSilhouette(this.kit,id,at,y+4,flip,row===1?frame:0);
      if(d.move==='preparing')drawAttackSignal(this.warning,at,y-68);
      if(working&&Math.abs(px-d.x)<156&&!task)task=residentJobs[id as keyof typeof residentJobs]??'';
    }
    const key=this.near(),person=h.book.people[key??''];
    const line=this.reminder&&this.reminder.until>run.arena.ticks&&Math.abs(this.temp[this.reminder.id].x-px)<155?
      this.reminder.text:'';
    const hints=['Santuari   ·   '+(place||'Galeria')+'   ·   '+run.journey!.fragments+' fragments    ',
      line||(key?'G    '+(person?'Parla amb '+person.name:service(key)):task||keyName('KeyQ')+'   Serveis del santuari'),
      keyName('KeyP')+'   Expedició     ·     '+keyName('KeyQ')+'   Serveis     ·     Esc   Opcions'];
    this.labels.forEach((v,i)=>{if(v.text!==hints[i])v.setText(hints[i]);v.setPosition(left+320,this.top+[53,284,78][i])});
    const count=this.labels[0];
    drawMemoryFragment(this.shardHUD.clear(),count.x+count.displayWidth/2-9,count.y+count.displayHeight/2,.72);
  }
  openMap(close:()=>void,id='play'){
    const action=id;
    if(action==='options'){this.options();return}
    if(this.h.book.people[action]&&!this.residentNearby(action)){close();return}
    guildMenu(this.run,action,this.travel,close,this.options,this.h.book.people[action]?action:undefined);
  }
  exit(close:()=>void){close()}
}

/** An ashlar end wall with a real collision line, painted over the empty
 * strip before the first chamber, down into the existing foundation. */
function paintWestWall(g:Phaser.GameObjects.Graphics,top:number,floor:number,restoration:number){
  const edge=sanctuaryWallColumn*32,left=edge-112;
  const repaired=restoration>=2;
  g.fillStyle(repaired?0x303139:0x21232a).fillRect(left,top,edge-left,Math.max(390,floor-top+56));
  const stone=repaired?[0x484850,0x44434b,0x53515a]:[0x39383e,0x313139,0x3e3a40];
  for(let y=top,row=0;y<floor+48;y+=16,row++){
    for(let x=left-20+(row%2)*18;x<edge-13;x+=36){
      const start=Math.max(left,x),width=Math.min(edge-13,x+34)-start;
      if(width<1)continue;
      const shade=(row+Math.floor(x/36))%3;
      g.fillStyle(stone[shade]).fillRect(start,y+1,width,14)
        .fillStyle(0x5d5558,repaired?.56:.35).fillRect(start,y+1,width,1)
        .fillStyle(ink,.3).fillRect(start,y+13,width,2);
    }
    g.fillStyle(row%3===0?0x5c5350:0x454148).fillRect(edge-13,y+1,13,14)
      .fillStyle(repaired?0x8c7d68:0x706058).fillRect(edge-2,y+2,2,12)
      .fillStyle(ink,.53).fillRect(edge-13,y+14,13,2);
  }
  g.fillStyle(0x484147).fillRect(edge-17,floor-8,17,8)
    .fillStyle(0x83745e).fillRect(edge-17,floor-8,17,2);
}
