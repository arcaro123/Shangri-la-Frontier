import Phaser from 'phaser';
import type {Fixture} from '../core/types';
import type {Arena} from '../world/arena';
// Native 960x540 HUD coordinate system, independent from combat simulation.
export class CombatHud{
 private root:Phaser.GameObjects.Container;
 private graphics:Phaser.GameObjects.Graphics;
 private hp:Phaser.GameObjects.Text;
 private boss:Phaser.GameObjects.Text;
 private names:Phaser.GameObjects.Text[];
 private ammo:Phaser.GameObjects.Text[];
 private icons:Phaser.GameObjects.Image[];
 private signature='';
 constructor(scene:Phaser.Scene,readonly f:Fixture){
  this.root=scene.add.container(0,0).setScale(f.width/960,f.height/540).setDepth(11);
  this.graphics=scene.add.graphics();this.root.add(this.graphics);
  const label=(x:number,y:number,size:number,color='#eee6d2')=>{const t=scene.add.text(x,y,'',{fontFamily:'sans-serif',fontSize:size+'px',color,fontStyle:'bold'});this.root.add(t);return t};
  this.hp=label(211,18,14).setOrigin(.5,0);
  this.boss=label(480,56,16,'#f0e6e6').setOrigin(.5,0);
  label(342,44,13).setOrigin(1,0).setText(f.player.name);
  this.names=[label(58,509,13),label(338,509,13)];
  this.ammo=[label(276,509,13,'#ffe6a0').setOrigin(1,0),label(556,509,13,'#ffe6a0').setOrigin(1,0)];
  label(58,492,12,'#a09dac').setText('ESQ. · J');label(338,492,12,'#a09dac').setText('DRET · K');
  label(948,473,12,'#e5d7b4').setOrigin(1,0).setText('A/D · ESPAI · C/MAJ · R reinici');
  label(948,493,12,'#e5d7b4').setOrigin(1,0).setText('1/2/3 · Equipar arma');
  label(948,513,10,'#9b9ba8').setOrigin(1,0).setText('VORTEX · SALA DE PROVES');
  this.root.add(scene.add.image(8,4,'hud-portrait').setOrigin(0));
  this.icons=[scene.add.image(35,508,'hud-weapon_'+f.kit[0]).setDisplaySize(36,36),scene.add.image(315,508,'hud-weapon_'+f.kit[1]).setDisplaySize(36,36)];
  this.root.add(this.icons);
 }
 update(a:Arena){
  const p=a.p,e=a.ogre.e,frac=Math.max(0,Math.min(1,p.hp/p.maxHp)),bossFrac=Math.max(0,Math.min(1,e.hp/e.maxHp)),shown=Math.max(0,Math.min(1,p.shownHp/p.maxHp));
  const amounts=p.kit.map(id=>this.f.weapons[id].ammo?Math.max(0,p.ammo[id]??this.f.weapons[id].ammo![0]):0);
  const signature=[Math.trunc(p.hp),p.maxHp,Math.floor(frac*270),Math.floor(shown*270),Math.floor(bossFrac*336),e.dead,a.ogre.phase(),p.lastSlot,...p.kit,...amounts.map(n=>Math.floor(n*120))].join(':');
  if(signature===this.signature)return;this.signature=signature;
  const g=this.graphics;g.clear();
  g.fillStyle(0x0b1018).fillRect(70,8,282,34).lineStyle(2,0x80663e).strokeRect(70,8,282,34).lineStyle(1,0xd9b478).strokeRect(73,11,276,28);
  g.fillStyle(0x301e26).fillRect(76,14,270,22).fillStyle(0xa08b70).fillRect(76,14,Math.floor(270*shown),22);
  const w=Math.floor(frac*270),color=frac<=.3?0xae343a:0x2f8e66;
  if(w>0)g.fillStyle(frac<=.3?0x7d252a:0x226649).fillRect(76,14,w,22).fillStyle(color).fillRect(76,14,w,18).fillStyle(frac<=.3?0xfc4b54:0x44ce94).fillRect(76,14,w,3);
  for(let i=1;i<5;i++)g.lineStyle(1,0x2d3732).lineBetween(76+54*i,32,76+54*i,35);
  this.hp.setText(Math.max(0,Math.trunc(p.hp))+' / '+p.maxHp);
  this.boss.setVisible(!e.dead);
  if(!e.dead){this.boss.setText('OGRE ANCESTRAL · Fase '+a.ogre.phase());g.fillStyle(0x1e0a0e).fillRoundedRect(312,80,336,14,4).fillStyle(0xc82837).fillRoundedRect(312,80,Math.floor(336*bossFrac),14,4).lineStyle(2,0xf0dcdc).strokeRoundedRect(312,80,336,14,4);for(const x of [424,536])g.lineBetween(x,80,x,94)}
  for(let i=0;i<2;i++){
   const id=p.kit[i],weapon=this.f.weapons[id],x=14+i*280,selected=i===p.lastSlot;
   const c=weapon.kind==='ranged'?0xebcd8c:0xe1e1f0;
   g.fillStyle(0x181422).fillRoundedRect(x,488,270,40,7).lineStyle(2,selected?c:0x565664).strokeRoundedRect(x,488,270,40,7);
   this.names[i].setText(weapon.name).setColor(selected?'#'+c.toString(16):'#9696a0');
   this.icons[i].setTexture('hud-weapon_'+id);
   this.ammo[i].setVisible(!!weapon.ammo);
   if(weapon.ammo){const amt=amounts[i],max=weapon.ammo[0];this.ammo[i].setText(Math.floor(amt)+'/'+max).setColor(amt>=1?'#ffe6a0':'#ff6e64');g.fillStyle(0x3c3228).fillRect(x+44,523,120,3).fillStyle(0xffc86e).fillRect(x+44,523,120*(amt>=max?1:amt-Math.floor(amt)),3)}
  }
 }
}
