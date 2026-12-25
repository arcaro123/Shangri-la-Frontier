import {BiomeHazardView} from './biome-hazard-view';
import {aerialHeadroom} from '../animations/boss-body';
import {SecretView} from './secret-view';
import {MiniMap} from '../ui/minimap';
import {openRefuge} from '../ui/refuge';
import type Phaser from 'phaser';
import {clamp} from '../core/types';
import type {Expedition} from '../world/expedition';
import {TILE,travelURL} from '../world/region';
import {Chart} from '../ui/chart';
import {Landscape} from './landscape';
import {FeatureView} from './feature-view';
import {WeaponLootView} from './weapon-loot';
import {sealedZone} from './zone-cues';
import {Landmarks} from './landmarks';
import {TerrainTone} from './terrain-tone';
import {prefs} from '../ui/preferences';

type Text=Phaser.GameObjects.Text;
export class FieldView{
  private hazards:BiomeHazardView;
  readonly map:Chart;
  readonly mini:MiniMap;
  private land:Landscape;
  private marks:Landmarks;
  private tone:TerrainTone;
  private lead=0;
  private featureView:FeatureView;
  private weaponLootView:WeaponLootView;
  private overlay:Phaser.GameObjects.Graphics;
  private zoneArt:Phaser.GameObjects.Graphics;
  private prompt:Text;
  private notice:Text;
  private stats:Text;
  private shade:Phaser.GameObjects.Image;
  private readonly secrets:SecretView;
  private x=NaN;
  private y=NaN;
  left=0;top=0;
  constructor(readonly scene:Phaser.Scene,readonly run:Expedition,private travel:(url:string)=>void){
    const r=run.r;
    this.land=new Landscape(scene,r,run.hazards.items);
    this.tone=new TerrainTone(scene,r);
    this.marks=new Landmarks(scene,r);
    this.secrets=new SecretView(scene);
    this.featureView=new FeatureView(scene,run);
    this.weaponLootView=new WeaponLootView(scene);
    this.map=new Chart(r);this.mini=new MiniMap(scene);
    if(run.journey?.home?.projects.includes('archive'))this.map.revealArea(...r.start,run.transit.found,25);
    this.hazards=new BiomeHazardView(scene);
    this.overlay=scene.add.graphics().setDepth(2.5);
    this.zoneArt=scene.add.graphics().setDepth(-5.4);
    this.shade=scene.add.image(0,0,'vignette').setOrigin(0).setDepth(6).setDisplaySize(640,360).setAlpha(.66).setVisible(scene.game.canvas.width>640);
    const label=(size:number,color:string)=>scene.add.text(0,0,'',{fontFamily:'sans-serif',fontSize:size+'px',color,
      fontStyle:'bold',backgroundColor:'#101720e0',align:'center',padding:{x:12,y:6}}).setResolution(1.5).setOrigin(.5,0).setScale(2/3).setDepth(12);
    this.prompt=label(15,'#ffdea2');
    this.notice=label(17,'#ffe7ba').setWordWrapWidth(630);
    this.stats=label(13,'#e1cfab').setOrigin(0,0);
  }
  private label(t:Text,x:number,y:number,msg:string){
    t.setVisible(!!msg);
    if(msg&&t.text!==msg)t.setText(msg);
    t.setPosition(this.left+x,this.top+y);
  }
  draw(px:number,py:number,ms:number){
    const {scene,run}=this,{r,arena:a,transit}=run,p=a.p;
    const eased=1-Math.exp(-Math.min(ms,100)/120);
    const intended=prefs.reduceMotion?0:clamp(p.vx*.16,-46,46);
    this.lead+=(intended-this.lead)*eased;
    const dx=clamp(px+this.lead-320,0,r.w*TILE-640);
    const guardian=a.director?.major&&run.active?a.director.e:undefined;
    const lift=guardian&&!guardian.dead&&!guardian.ground
      ?aerialHeadroom(px,py,py-226,guardian.cx,guardian.y-(guardian.flying?34:63),prefs.reduceMotion):0;
    const dy=clamp(py-226-lift,0,r.h*TILE-360);
    // Keep the horizon steady on the one-tile ramps and small landings.
    const blend=1-Math.exp(-Math.min(ms,100)/85);
    this.x=!Number.isFinite(this.x)||Math.abs(this.x-dx)>300?dx:this.x+blend*(dx-this.x);
    this.y=!Number.isFinite(this.y)||Math.abs(this.y-dy)>165?dy:this.y+blend*(dy-this.y);
    const left=this.left=Math.round(this.x),top=this.top=Math.round(this.y);
    scene.cameras.main.centerOn(left+320,top+180);
    const t=a.ticks/60;
    this.land.draw(left,top,t,px,py-p.h/2);
    this.tone.draw(left,top);
    this.marks.draw(left,top,t,transit,run.cleared,run.steps,run.solved,run.unlocked,run.hasExitKey);
    this.secrets.draw(run,left,top,t);
    this.shade.setPosition(left,top);
    const g=this.overlay.clear();
    this.weaponLootView.draw(run.weaponLoot,left,top);
    for(const o of run.rewards.shards){
      const y=o.y+Math.sin(3*t)*3;
      g.fillStyle(0x78edff,.22).fillCircle(o.x,y,14).fillStyle(0xd5feff).fillTriangle(o.x,y-9,o.x-6,y,o.x+6,y)
        .fillStyle(0x46c9f5).fillTriangle(o.x,y+9,o.x-6,y,o.x+6,y);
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
    this.map.reveal(p.cx,p.cy,transit.found,run.journey?.radius);
    this.mini.draw(this.map,run,left,top);
    this.label(this.stats,7,47,r.name+'   ·   '+this.map.percent+' %   ·   '+run.cells+' brases');
    this.label(this.notice,320,78,run.noticeTime>0&&p.hp>0?run.notice:'');
    this.label(this.prompt,320,278,run.prompt);
  }
  openMap(close:()=>void){
    const {arena:{p},transit,cleared}=this.run;
    this.map.open(p.cx,p.cy,transit.found,{
      campaign:!!this.run.journey?.home,close,cleared,travel:(level,seed,variant)=>location.replace(travelURL(location.href,level,seed,[],variant)),
      arena:()=>location.replace(travelURL(location.href))
    });
  }
  exit(close:()=>void){
    const {run}=this,r=run.r;
    const dialog=document.createElement('dialog');
    dialog.className='vx-routes';
    dialog.style.cssText='max-width:min(500px,90vw);padding:30px;background:#141d2a;color:#efe9dd;border:1px solid #d5b170;box-shadow:0 10px 150px #000;font:16px system-ui;text-align:center';
    dialog.innerHTML='<style>.vx-routes::backdrop{background:#04080ed6}.vx-routes button{padding:10px 16px;background:#25334a;color:#fff4d5;border:1px solid #967b56;cursor:pointer;margin:6px}.vx-routes button:hover{background:#665437}</style>';
    const heading=document.createElement('h2');
    heading.style.cssText='font:600 26px Georgia;color:#ffdd99;margin:0 0 12px';
    heading.textContent=run.routes.length?'Portal del refugi':'Has arribat al final del camí';
    dialog.append(heading);
    const summary=document.createElement('p');
    summary.textContent=r.name+' · '+this.map.percent+' % explorat · '+run.cells+' brases';
    dialog.append(summary);
    const button=(name:string,action:()=>void)=>{
      const el=document.createElement('button');el.textContent=name;el.onclick=action;dialog.append(el);
    };
    let enter=false;
    if(run.routes.length)button('Entra al refugi',()=>{enter=true;dialog.close()});
    else if(run.journey?.home){
      const j=run.journey,h=j.home!;
      button('Travessa el portal de la llum',()=>{
        j.fragments=run.features.fragments;
        const [title,lines]=h.book.endings[h.win(j)];
        dialog.replaceChildren(heading);heading.textContent=title;
        for(const text of lines){const p=document.createElement('p');p.textContent=text;dialog.append(p)}
        dialog.oncancel=e=>e.preventDefault();
        button('Torna al santuari',()=>{
          dialog.onclose=null;dialog.remove();j.reset();this.travel(travelURL(location.href));
        });
      });
    }
    else button('Sala de combat',()=>location.replace(travelURL(location.href)));
    button('Continua explorant',()=>dialog.close());
    dialog.onkeydown=e=>e.stopPropagation();
    dialog.onclose=()=>{
      dialog.remove();
      if(!enter){run.departure=false;close();return}
      openRefuge(run,id=>{
        const next=new URL(travelURL(location.href,id,r.seed,run.visited));
        const q=next.searchParams,gear=run.journey!.gear!;
        q.set('classe',run.f.classInfo.id??'espadatxi');q.set('j',gear[0].id);q.set('k',gear[1].id);
        if(run.f.classInfo.skills){q.set('e',run.f.classInfo.skills[0]);q.set('r',run.f.classInfo.skills[1])}
        this.travel(next.href);
      });
    };
    document.body.append(dialog);dialog.showModal();
  }
}
