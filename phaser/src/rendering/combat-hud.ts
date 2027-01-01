import {keyName} from '../ui/preferences';
import Phaser from 'phaser';
import type {Fixture} from '../core/types';
import type {Arena} from '../world/arena';
import {stormNeedleId,stormChargeTime} from '../weapons/storm-needle';
// Small etched frames stay subordinate to the playfield. Bake the corners
// and metal grain once; the actual HP/ammo overlays remain cheap rectangles.
function hudPlate(c:CanvasRenderingContext2D,w:number,h:number,edge:string,glint:string){
 const bevel=(d:number)=>{c.beginPath();c.moveTo(d+6,d);c.lineTo(w-d-6,d);c.lineTo(w-d,d+6);c.lineTo(w-d,h-d-6);c.lineTo(w-d-6,h-d);c.lineTo(d+6,h-d);c.lineTo(d,h-d-6);c.lineTo(d,d+6);c.closePath()};
 const stone=c.createLinearGradient(0,0,0,h);
 stone.addColorStop(0,'#2c303a');stone.addColorStop(.42,'#171c27');stone.addColorStop(1,'#111722');
 bevel(1);c.fillStyle=stone;c.fill();c.strokeStyle=edge;c.lineWidth=1;c.stroke();
 bevel(3);c.strokeStyle='#090d15';c.stroke();bevel(4);c.strokeStyle=edge;c.globalAlpha=.6;c.stroke();c.globalAlpha=1;
 c.fillStyle=glint;for(const x of [7,w-9])for(const y of [6,h-8])c.fillRect(x,y,2,2);
 c.fillStyle='#48404a';for(let i=0;i<5;i++){const x=w-26+i*3;c.fillRect(x,h-9+(i%2),1,3-i%2)}
}
// One static HUD texture, ordinary batched rectangles for changing bars.
// Avoid regenerating rounded Graphics paths or uploading text every frame.
export class CombatHud{
 private hotkeys=new Map<Phaser.GameObjects.Text,()=>string>();
 private menuNodes:Phaser.GameObjects.Text[]=[];
 bindings(){
  for(const [node,value] of this.hotkeys)node.setText(value());
  let x=946;
  for(const node of this.menuNodes){node.setX(x);x-=node.width+8}
 }
 private root:Phaser.GameObjects.Container;
 hide(){this.root.setVisible(false)}
 private hp:Phaser.GameObjects.Text;
 private boss:Phaser.GameObjects.Text;
 private names:Phaser.GameObjects.Text[];
 private ammo:Phaser.GameObjects.Text[];
 private icons:Phaser.GameObjects.Image[];
 private shown:Phaser.GameObjects.Rectangle;
 private health:Phaser.GameObjects.Rectangle[];
 private bossFill:Phaser.GameObjects.Rectangle;
 private bossNodes:Phaser.GameObjects.GameObject[];
 private slots:Phaser.GameObjects.Image[]=[];
 private reload:Phaser.GameObjects.Rectangle[]=[];
 private reloadBack:Phaser.GameObjects.Rectangle[]=[];
 private skillNames:Phaser.GameObjects.Text[]=[];
 private skillValues:Phaser.GameObjects.Text[]=[];
 private flask?:Phaser.GameObjects.Text;
 private shield?:Phaser.GameObjects.Text;
 private ending?:Phaser.GameObjects.Text;
 constructor(scene:Phaser.Scene,readonly f:Fixture,choose?:()=>void,journal?:()=>void,travel?:()=>void,hall=false){
  this.root=scene.add.container(0,0).setScale(f.width/960,f.height/540).setDepth(11);
  const add=<T extends Phaser.GameObjects.GameObject>(node:T):T=>{this.root.add(node);return node};
  const rect=(x:number,y:number,w:number,h:number,c:number)=>add(scene.add.rectangle(x,y,w,h,c).setOrigin(0));
  const label=(x:number,y:number,size:number,color='#eee6d2')=>add(scene.add.text(x,y,'',{fontFamily:'sans-serif',fontSize:size+'px',color,fontStyle:'bold'}));
  const hot=(node:Phaser.GameObjects.Text,text:()=>string)=>{this.hotkeys.set(node,text);node.setText(text())};
  const texture=(key:string,w:number,h:number,paint:(c:CanvasRenderingContext2D)=>void)=>{
   if(!scene.textures.exists(key)){const t=scene.textures.createCanvas(key,w,h);if(!t)throw Error(key);paint(t.getContext());t.refresh()}
  };
  texture('hud-static-frame',284,36,c=>{
   hudPlate(c,284,36,'#aa8d64','#efc586');
   c.fillStyle='#301e26';c.fillRect(7,7,270,22);
   c.fillStyle='#51373c';c.fillRect(7,28,270,1);
  });
  add(scene.add.image(69,7,'hud-static-frame').setOrigin(0));
  this.shown=rect(76,14,270,22,0xa08b70);
  this.health=[rect(76,14,270,22,0x226649),rect(76,14,270,18,0x2f8e66),rect(76,14,270,3,0x44ce94)];
  for(let i=1;i<5;i++)rect(76+54*i,32,1,3,0x2d3732);
  this.hp=label(211,18,14).setOrigin(.5,0);
  label(342,44,13).setOrigin(1,0).setText(f.player.name);
  add(scene.add.image(8,4,'hud-portrait').setOrigin(0));
  const bossBack=rect(312,80,336,14,0x1e0a0e);
  this.bossFill=rect(312,80,336,14,0xc82837);
  const outline=add(scene.add.rectangle(312,80,336,14).setOrigin(0).setStrokeStyle(2,0xf0dcdc));
  this.boss=label(480,56,16,'#f0e6e6').setOrigin(.5,0);
  this.bossNodes=[bossBack,this.bossFill,outline,this.boss,rect(424,80,1,14,0xf0dcdc),rect(536,80,1,14,0xf0dcdc)];
  for(const [key,c] of [['off','#565664'],['melee','#e1e1f0'],['ranged','#ebcd8c']]){
   texture('hud-slot-'+key,272,42,ctx=>hudPlate(ctx,272,42,c,key==='ranged'?'#ffcd84':key==='melee'?'#d8dcf5':'#8c8794'));
  }
  for(let i=0;i<2;i++){const x=14+i*280;this.slots.push(add(scene.add.image(x-1,487,'hud-slot-off').setOrigin(0)));this.reloadBack.push(rect(x+44,523,120,3,0x3c3228));this.reload.push(rect(x+44,523,120,3,0xffc86e))}
  this.names=[label(58,509,13),label(338,509,13)];
  this.ammo=[label(276,509,13,'#ffe6a0').setOrigin(1,0),label(556,509,13,'#ffe6a0').setOrigin(1,0)];
  hot(label(58,492,12,'#a09dac'),()=> 'ESQ. · '+keyName('KeyJ'));hot(label(338,492,12,'#a09dac'),()=> 'DRET · '+keyName('KeyK'));
  if(choose){
   // The on-field shortcuts are still active; only the practice arena,
   // which has no field HUD, retains the mouse-accessible toolbar.
   if(!f.exploring&&!hall){
    const menuButton=(title:string,action:()=>void)=>{
      const node=label(946,10,14,'#f3d9a1').setOrigin(1,0).setText(title)
        .setPadding(14,8).setBackgroundColor('#29231f').setInteractive({useHandCursor:true});
      node.on('pointerdown',action);
      node.on('pointerover',()=>node.setColor('#fff2d6').setBackgroundColor('#56412b'));
      node.on('pointerout',()=>node.setColor('#f3d9a1').setBackgroundColor('#29231f'));
      this.menuNodes.push(node);return node;
    };
    hot(menuButton('',choose),()=>keyName('KeyB')+'   Equipament');
    if(journal)hot(menuButton('',journal),()=>keyName('KeyN')+'   Bestiari');
    if(travel)menuButton('V   Explora',travel);
   }
   this.shield=label(76,45,12,'#8bd6ff');
   this.ending=label(480,212,18,'#f3d9a1').setOrigin(.5)
    .setAlign('center').setLineSpacing(8).setPadding(24,16).setBackgroundColor('#111722').setVisible(false);
   hot(label(942,467,12,'#e5d7b4').setOrigin(1,0),()=>keyName('KeyA')+'/'+keyName('KeyD')+' Mou-te   ·   '+keyName('Space')+' Salta   ·   '+keyName('KeyC')+' Esquiva   ·   '+(f.exploring?keyName('KeyG')+' Interactua   ·   Esc Pausa':'Retorn Reinicia   ·   Esc Pausa'));
   for(let i=0;i<2;i++){
    const x=576+137*i,id=f.classInfo.skills?.[i];
    rect(x,488,130,40,0x443f54);
    rect(x+1,489,128,38,0x181422);
    hot(label(x+8,492,12,'#f5c979'),()=>keyName(i===0?'KeyE':'KeyR'));
    this.skillNames.push(label(x+8,508,12).setText(id?f.skills?.[id]?.name??id:''));
    this.skillValues.push(label(x+121,492,11).setOrigin(1,0));
   }
   rect(851,488,95,40,0x3e615b);
   rect(852,489,93,38,0x101f22);
   hot(label(859,492,12,'#8de6bd'),()=>keyName('KeyF')+'   Mantén');
   this.flask=label(859,508,12);
  }else{
   label(948,473,12,'#e5d7b4').setOrigin(1,0).setText('A/D · ESPAI · C/MAJ · R reinici');
   label(948,493,12,'#e5d7b4').setOrigin(1,0).setText('1/2/3 · Equipar arma');
   label(948,513,10,'#9b9ba8').setOrigin(1,0).setText('VORTEX · SALA DE PROVES');
  }
  this.icons=[add(scene.add.image(35,508,'hud-weapon_'+f.kit[0]).setDisplaySize(36,36)),add(scene.add.image(315,508,'hud-weapon_'+f.kit[1]).setDisplaySize(36,36))];
  this.bindings();
 }
 private text(node:Phaser.GameObjects.Text,value:string,color?:string){if(node.text!==value)node.setText(value);if(color&&node.style.color!==color)node.setColor(color)}
 private bar(node:Phaser.GameObjects.Rectangle,w:number,color?:number){if(node.displayWidth!==w)node.displayWidth=w;if(color!==undefined&&node.fillColor!==color)node.setFillStyle(color);node.setVisible(w>0)}
 update(a:Arena,left=0,top=0,viewScale=1){
  this.root.setPosition(left,top).setScale(this.f.width/960*viewScale,this.f.height/540*viewScale);
  const boss=a.guardian??a.director;
  const p=a.p,e=boss?.e??(this.f.exploring?undefined:a.enemies.find(enemy=>!enemy.dead)??a.enemies[0]),frac=Math.max(0,Math.min(1,p.hp/p.maxHp)),bossFrac=e?Math.max(0,Math.min(1,e.hp/e.maxHp)):0,shown=Math.max(0,Math.min(1,p.shownHp/p.maxHp));
  this.bar(this.shown,Math.floor(shown*270));
  const w=Math.floor(frac*270),low=frac<=.3;
  this.bar(this.health[0],w,low?0x7d252a:0x226649);this.bar(this.health[1],w,low?0xae343a:0x2f8e66);this.bar(this.health[2],w,low?0xfc4b54:0x44ce94);
  this.text(this.hp,Math.max(0,Math.trunc(p.hp))+' / '+p.maxHp);
  if(this.ending){
   const win=!this.f.exploring&&!!e?.dead&&a.enemies.every(enemy=>enemy.dead);
   this.ending.setVisible(p.hp>0&&win);
   if(this.ending.visible)this.text(this.ending,'Sala superada'+'\nRetorn · Torna-hi     B · Equipament');
  }
  if(this.flask){
   this.text(this.flask,p.healT>0?'Cura '+Math.round(p.healT/.6*100)+'%':this.f.exploring?'Flascó':'Flascó × '+p.flasks,p.flasks?'#dfefe9':'#967b7c');
   this.text(this.shield!,p.shield>0?'Barrera  '+Math.ceil(p.shield)+'  ·  '+Math.ceil(p.shieldT)+' s':'');
   this.skillValues.forEach((value,i)=>{
    const cd=a.skills.cooldowns[i],id=this.f.classInfo.skills?.[i];
    if(id)this.text(this.skillNames[i],this.f.skills?.[id]?.name??id);
    this.text(value,cd>0?Math.ceil(cd)+' s':'A punt',cd>0?'#dca76e':'#87d9b2');
   });
  }
  for(const node of this.bossNodes)(node as Phaser.GameObjects.Rectangle).setVisible(!!e&&!e.dead);
  if(e&&!e.dead){this.text(this.boss,boss?(this.f.guardianId?e.spec.name.toLocaleUpperCase('ca'):'OGRE ANCESTRAL')+' · Fase '+boss.phase():e.spec.name.toLocaleUpperCase('ca')+(e.spec.elite?' · Elit':''));this.bar(this.bossFill,Math.floor(336*bossFrac))}
  for(let i=0;i<2;i++){
   const id=p.kit[i],weapon=this.f.weapons[id],selected=i===p.lastSlot;
   const ranged=weapon.kind==='ranged',key='hud-slot-'+(selected?(ranged?'ranged':'melee'):'off');
   if(this.slots[i].texture.key!==key)this.slots[i].setTexture(key);
   this.text(this.names[i],weapon.name,selected?(ranged?'#ebcd8c':'#e1e1f0'):'#9696a0');
   const icon='hud-weapon_'+id;if(this.icons[i].texture.key!==icon)this.icons[i].setTexture(icon).setDisplaySize(36,36);
   if(id===stormNeedleId){
    const charge=p.stormCharge?.slot===i?p.stormCharge:undefined;
    this.ammo[i].setVisible(true);this.reloadBack[i].setVisible(!!charge);
    this.text(this.ammo[i],charge?(charge.seconds>=stormChargeTime?'Deixa anar':Math.floor(charge.seconds/stormChargeTime*100)+'%'):'Mantén',charge?'#c5ecff':'#9889ba');
    this.bar(this.reload[i],charge?Math.floor(charge.seconds/stormChargeTime*120):0,0x978fff);
    continue;
   }
   this.ammo[i].setVisible(!!weapon.ammo);this.reloadBack[i].setVisible(!!weapon.ammo);
   if(weapon.ammo){
    const max=p.ammoMax(id),amt=Math.max(0,p.ammo[id]??max);
    const finite=weapon.ammo[1]===0;
    const channel=finite&&p.attack?.weapon.id===id&&!p.attack.fired?p.attack:null;
    const ratio=channel?Math.min(1,channel.t/channel.weapon.startup):finite?amt/max:amt>=max?1:amt-Math.floor(amt);
    this.text(this.ammo[i],Math.floor(amt)+'/'+Math.floor(max),amt>=1?(finite?'#e4bcfa':'#ffe6a0'):'#ff6e64');
    this.bar(this.reload[i],Math.floor(120*ratio),finite?0xd39afd:0xffc86e);
   }
   else this.reload[i].setVisible(false);
  }
 }
}
