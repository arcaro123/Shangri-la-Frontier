import {KingMeadowArt} from './king-meadow-art';
import {wallFallTime} from '../world/king-passage';
import {drawKingPassage} from './king-passage-view';
import {SkillLootView} from './skill-loot';
import {BiomeHazardView} from './biome-hazard-view';
import {aerialHeadroom} from '../animations/boss-body';
import {SecretView} from './secret-view';
import {MiniMap} from '../ui/minimap';
import {Refuge} from '../campaign/refuge';
import {leaveFree} from '../campaign/free';
import {openRefugeRoom} from '../ui/refuge-room';
import refugeStyles from '../ui/refuge-room.css?inline';
import type Phaser from 'phaser';
import {clamp} from '../core/types';
import type {Expedition} from '../world/expedition';
import {TILE,travelURL} from '../world/region';
import {drawMemoryFragment} from './memory-fragment';
import {Chart} from '../ui/chart';
import {Landscape} from './landscape';
import {FeatureView} from './feature-view';
import {WeaponLootView} from './weapon-loot';
import {sealedZone} from './zone-cues';
import {Landmarks} from './landmarks';
import {TerrainTone} from './terrain-tone';
import {prefs} from '../ui/preferences';
import {drawGuildHoist} from './guild-hoist-art';

type Text=Phaser.GameObjects.Text;
export class FieldView{
  private hazards:BiomeHazardView;
  private suppliesArt:Phaser.GameObjects.Graphics;
  readonly map:Chart;
  readonly mini:MiniMap;
  private land:Landscape;
  private marks:Landmarks;
  private tone:TerrainTone;
  private lead=0;
  private featureView:FeatureView;
  private skillLootView:SkillLootView;
  private weaponLootView:WeaponLootView;
  private scenery:Phaser.GameObjects.Graphics;
  private overlay:Phaser.GameObjects.Graphics;
  private zoneArt:Phaser.GameObjects.Graphics;
  private caveArt?:Phaser.GameObjects.Graphics;
  private meadow?:KingMeadowArt;
  private caveVisual=-1;
  private prompt:Text;
  private notice:Text;
  private readonly biomeTitle:Text;
  private readonly supplies:Text[];
  private readonly supplyRoot:Phaser.GameObjects.Container;
  private previousSupplies='';
  private shade:Phaser.GameObjects.Image;
  private readonly secrets:SecretView;
  private x=NaN;
  private y=NaN;
  private frameScale=1;
  get viewScale(){return this.frameScale;}
  left=0;top=0;
  constructor(readonly scene:Phaser.Scene,readonly run:Expedition,private travel:(url:string)=>void){
    const r=run.r;
    this.land=new Landscape(scene,r,run.hazards.items,run.hoist);
    this.tone=new TerrainTone(scene,r);
    this.marks=new Landmarks(scene,r);
    this.secrets=new SecretView(scene);
    this.featureView=new FeatureView(scene,run);
    this.skillLootView=new SkillLootView(scene);
    this.weaponLootView=new WeaponLootView(scene);
    this.map=new Chart(r,()=>run.hoist?{ends:run.hoist,state:run.hoistState}:undefined);this.mini=new MiniMap(scene);
    if(run.journey?.home?.projects.includes('archive'))this.map.revealArea(...r.start,run.transit.found,25);
    this.hazards=new BiomeHazardView(scene);
    this.scenery=scene.add.graphics().setDepth(-.4);
    this.overlay=scene.add.graphics().setDepth(2.5);
    this.zoneArt=scene.add.graphics().setDepth(-5.4);
    this.shade=scene.add.image(0,0,'vignette').setOrigin(0).setDepth(6).setDisplaySize(640,360).setAlpha(.66).setVisible(scene.game.canvas.width>640);
    const label=(size:number,color:string)=>scene.add.text(0,0,'',{fontFamily:'sans-serif',fontSize:size+'px',color,
      fontStyle:'bold',backgroundColor:'#101720e0',align:'center',padding:{x:12,y:6}}).setResolution(1.5).setOrigin(.5,0).setScale(2/3).setDepth(12);
    this.prompt=label(15,'#ffdea2');
    this.notice=label(17,'#ffe7ba').setWordWrapWidth(630);
    this.biomeTitle=label(14,'#f1d7a4');
    this.supplies=Array.from({length:3},()=>label(12,'#efddbb').setPadding(0).setBackgroundColor('rgba(0,0,0,0)').setOrigin(0,0));
    this.suppliesArt=scene.add.graphics();
    this.supplyRoot=scene.add.container(0,0,[this.suppliesArt,...this.supplies]).setDepth(12);
  }
  private label(t:Text,x:number,y:number,msg:string){
    t.setVisible(!!msg);
    if(msg&&t.text!==msg)t.setText(msg);
    t.setPosition(this.left+x*this.frameScale,this.top+y*this.frameScale).setScale(2/3*this.frameScale);
  }
  private drawSupplies(){
    const {arena:{p},cells,features}=this.run;
    // The legibility of full counts matters more than fitting them into a
    // predetermined column, especially with banked endgame resources.
    const counts=[String(p.flasks),String(cells),String(features.fragments)];
    this.supplyRoot.setPosition(this.left,this.top).setScale(this.frameScale);
    const key=counts.join(':');
    if(this.previousSupplies===key)return;
    this.previousSupplies=key;
    const g=this.suppliesArt.clear(),y=55;
    let x=48;
    for(let i=0;i<counts.length;i++){
      const label=this.supplies[i],iconX=x+9;
      label.setPosition(x+19,y-5).setText(counts[i]);
      const w=Math.max(32,label.displayWidth+24);
      g.fillStyle(0x121722,.9).fillRect(x,y-7,w,15)
        .fillStyle(0x796442,.8).fillRect(x+1,y+7,w-2,1);
      if(i===0){
        g.fillStyle(0x283644).fillRect(iconX-4,y-2,8,7)
          .fillStyle(0x657a89).fillRect(iconX-2,y-5,4,3)
          .fillStyle(0xcaa776).fillRect(iconX-2,y-6,4,2)
          .fillStyle(0x43b09d).fillRect(iconX-3,y,6,4)
          .fillStyle(0xa6e9ca).fillRect(iconX-2,y+1,2,2);
      }else if(i===1){
        g.fillStyle(0x8d402c).fillTriangle(iconX-5,y+4,iconX+5,y+4,iconX+1,y-6)
          .fillStyle(0xec8635).fillTriangle(iconX-4,y+3,iconX+4,y+3,iconX+1,y-4)
          .fillStyle(0xffd17c).fillTriangle(iconX-2,y+3,iconX+2,y+3,iconX,y-1);
      }else drawMemoryFragment(g,iconX,y,.84);
      x+=w+4;
    }
  }
  draw(px:number,py:number,ms:number,cinema=false){
    const {scene,run}=this,{r,arena:a,transit}=run,p=a.p;
    const eased=1-Math.exp(-Math.min(ms,100)/120);
    const intended=prefs.reduceMotion?0:clamp(p.vx*.16,-46,46);
    this.lead+=(intended-this.lead)*eased;
    const gate=r.kingPassage,corpse=run.kingCorpse;
    // Keep both bodies and the breakable wall in one composition, even
    // when the final blow landed at the opposite end of the long arena.
    const influence=gate&&corpse&&Math.abs(py-gate.floor)<220?
      cinema?1:clamp((px-(gate.x-410))/325,0,1):0;
    const min=corpse?Math.min(corpse[0]-138,px-85):px-320;
    const max=gate?Math.max(gate.x+216,px+95):px+320;
    const targetScale=1+influence*(Math.max(1,(max-min)/640)-1);
    const blend=prefs.reduceMotion?1:1-Math.exp(-Math.min(ms,100)/85);
    this.frameScale+=(targetScale-this.frameScale)*blend;
    const width=640*this.frameScale,height=360*this.frameScale;
    const center=px+this.lead+influence*((min+max)/2-px-this.lead);
    const dx=clamp(center-width/2,0,r.w*TILE-width);
    const guardian=a.director?.major&&run.active?a.director.e:undefined;
    const lift=guardian&&!guardian.dead&&!guardian.ground
      ?aerialHeadroom(px,py,py-226,guardian.cx,guardian.y-(guardian.flying?34:63),prefs.reduceMotion):0;
    const dy=clamp(py-226-lift-(height-360)*.53,0,r.h*TILE-height);
    this.x=!Number.isFinite(this.x)||Math.abs(this.x-dx)>460?dx:this.x+blend*(dx-this.x);
    this.y=!Number.isFinite(this.y)||Math.abs(this.y-dy)>165?dy:this.y+blend*(dy-this.y);
    const left=this.left=Math.round(this.x),top=this.top=Math.round(this.y);
    scene.cameras.main.setZoom(scene.game.canvas.width/width).centerOn(left+width/2,top+height/2);
    const t=a.ticks/60;
    this.land.draw(left,top,t,px,py-p.h/2,width,height);
    if(gate){
      this.caveArt??=scene.add.graphics().setDepth(-.07);
      const seen=gate.x+430>left&&gate.x-155<left+width;
      if(seen)this.meadow??=new KingMeadowArt(scene,gate);
      this.meadow?.draw(clamp((run.wallFall-.12)/.51,0,1),seen);
      const animated=run.wallFall>=0&&run.wallFall<wallFallTime||
        !prefs.reduceMotion&&(run.wallStrike?.age??1)<.35;
      const visual=!seen?-1:animated?NaN:run.wallFall>=wallFallTime?4:run.wallHits;
      if(this.caveVisual!==visual){
        this.caveVisual=visual;
        this.caveArt.clear();
        if(seen)drawKingPassage(this.caveArt,gate,run.wallFall,run.wallHits,prefs.reduceMotion,run.wallStrike,t);
      }
    }
    this.tone.draw(left,top);
    this.marks.draw(left,top,t,transit,run.cleared,run.steps,run.solved,run.unlocked,run.hasExitKey);
    this.secrets.draw(run,left,top,t);
    this.shade.setPosition(left,top).setDisplaySize(width,height);
    drawGuildHoist(this.scenery.clear(),run,left,top);
    const g=this.overlay.clear();
    this.weaponLootView.draw(run.weaponLoot,left,top);
    this.skillLootView.draw(run,left,top);
    for(const o of run.rewards.shards){
      const y=o.y+(prefs.reduceMotion?0:Math.sin(3*t)*2);
      g.fillStyle(0x9f87ec,.15).fillCircle(o.x,y,13);
      drawMemoryFragment(g,o.x,y);
    }
    for(const s of run.rewards.sparks(prefs.reduceMotion)){
      g.lineStyle(2,0xff8e42,.42*s.str).lineBetween(s.tx,s.ty,s.x,s.y)
        .fillStyle(0xec832d,.25*s.str).fillCircle(s.x,s.y,6)
        .fillStyle(0xffd385,.94*s.str).fillTriangle(s.x,s.y-4,s.x-3,s.y,s.x+3,s.y)
        .fillTriangle(s.x,s.y+3,s.x-3,s.y,s.x+3,s.y)
        .fillStyle(0xfff0b3).fillRect(Math.round(s.x)-1,Math.round(s.y)-1,2,2);
    }
    run.pitfalls.draw(g,left,top,t);
    this.hazards.draw(run.hazards,left,top,prefs.reduceMotion);
    run.sites.draw(g,left,top,t);
    const zone=this.zoneArt.clear();
    for(let i=0;i<r.objects.length;i++){
      const o=r.objects[i];
      if(o.kind==='boss'||o.kind==='ambush')
        sealedZone(zone,o,o===run.active,left,top,prefs.reduceMotion?0:t,r.theme,run.cleared.has(i));
    }
    this.featureView.draw(g,left,top,t);
    for(const o of run.features.reveals)this.map.revealArea(o.x,o.y,transit.found,o.radius);
    run.features.reveals.length=0;
    this.map.reveal(p.cx,p.cy,transit.found,run.journey?.radius,run.kingWallClosed);
    this.mini.draw(this.map,run,left,top,this.frameScale);
    this.drawSupplies();
    this.label(this.biomeTitle,320,10,r.name);
    this.label(this.notice,320,78,run.visibleNotice);
    this.label(this.prompt,320,278,run.prompt||(!run.active&&p.hp>0&&!run.transit.riding?run.sites.aidHint(a):''));
  }
  hideInterface(){
    this.prompt.setVisible(false);this.notice.setVisible(false);this.biomeTitle.setVisible(false);
    this.supplyRoot.setVisible(false);this.mini.hide();
  }
  openMap(close:()=>void){
    const {arena:{p},transit,cleared}=this.run;
    this.map.open(p.cx,p.cy,transit.found,{
      campaign:!!this.run.journey?.home,close,cleared,stoneBlocksExit:this.run.kingWallClosed,hasExitKey:this.run.hasExitKey,radius:this.run.journey?.radius,travel:(level,seed,variant)=>location.replace(travelURL(location.href,level,seed,[],variant))
    });
  }
  exit(close:()=>void,save:()=>void,saveEnding:()=>string){
    const {run}=this,r=run.r;
    const enter=(home:Refuge)=>{
      save();openRefugeRoom(home,save,()=>{
        const next=new URL(travelURL(location.href,home.destination,r.seed,run.visited));
        const q=next.searchParams,gear=home.gear;
        q.set('classe',run.f.classInfo.id??'espadatxi');q.set('j',gear[0].id);q.set('k',gear[1].id);
        if(run.f.classInfo.skills){q.set('e',run.f.classInfo.skills[0]);q.set('r',run.f.classInfo.skills[1])}
        this.travel(next.href);
      });
    };
    if(run.refuge){enter(run.refuge);return}
    const dialog=document.createElement('dialog');
    dialog.className='vx-routes vx-route-choice';
    dialog.innerHTML='<style>'+refugeStyles+'</style>';
    dialog.setAttribute('aria-label','Sortida del bioma');
    const heading=document.createElement('h2');
    heading.textContent=run.routes.length?'Tria el següent nivell':'Has arribat al final del camí';
    dialog.append(heading);
    const button=(name:string,action:()=>void)=>{
      const el=document.createElement('button');el.type='button';el.textContent=name;el.onclick=action;dialog.append(el);
    };
    let next:number|undefined;
    if(run.routes.length){
      for(const id of run.routes)button(run.f.difficultyRules!.names[id],()=>{next=id;dialog.close()});
    }else if(run.journey?.free){
      button('Completa l’expedició lliure',()=>{
        dialog.onclose=null;dialog.remove();
        this.travel(location.pathname);
      });
      button('Continua explorant',()=>dialog.close());
    }else if(run.journey?.home){
      const j=run.journey,h=j.home!;
      button('Travessa el portal de la llum',()=>{
        const [title,lines]=h.book.endings[h.finishAtSanctuary(j,run.features.fragments)];
        // Once the ending is visible, a reload must return to the sanctuary
        // with the victory and its rewards, not to the already beaten arena.
        const error=saveEnding();
        const style=dialog.querySelector('style')!;
        dialog.replaceChildren(style,heading);heading.textContent=title;
        for(const text of lines){const p=document.createElement('p');p.textContent=text;dialog.append(p)}
        if(error){const notice=document.createElement('p');notice.setAttribute('role','status');notice.textContent=error;dialog.append(notice)}
        dialog.oncancel=e=>e.preventDefault();
        button('Torna al santuari',()=>{
          dialog.onclose=null;dialog.remove();this.travel(travelURL(location.href));
        });
      });
      button('Continua explorant',()=>dialog.close());
    }else{
      button('Menú principal',()=>location.replace(location.pathname));
      button('Continua explorant',()=>dialog.close());
    }
    dialog.onkeydown=e=>e.stopPropagation();
    dialog.onclose=()=>{
      dialog.remove();
      if(next!==undefined){
        if(!run.journey?.free){enter(new Refuge(run,next));return}
        const url=leaveFree(run,next,location.href);
        if(url){this.travel(url);return}
      }
      run.departure=false;close();
    };
    document.body.append(dialog);dialog.showModal();
  }
}
