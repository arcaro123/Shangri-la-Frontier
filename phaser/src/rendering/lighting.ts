import Phaser from 'phaser';
import type {Fixture} from '../core/types';
import type {Arena} from '../world/arena';
import {ambientRGB} from './light-field';
// CPU composition only at the native low-detail 160x90 field resolution;
// the 960x540 world multiplication and additive sprites are GPU blended.
// Texture refresh is skipped if neither positions nor impact strength changed.
export class ArenaLighting{
  readonly field:Phaser.Textures.CanvasTexture;
  readonly overlay:Phaser.GameObjects.Image;
  readonly direct:Phaser.GameObjects.Image;
  readonly flashes:Phaser.GameObjects.Image[];
  readonly staticMap:CanvasImageSource;
  readonly playerMask:CanvasImageSource;
  readonly impactMask:CanvasImageSource;
  previous='';
  refreshes=0; composeMs=0; lastRefresh=-Infinity;
  readonly fullRate=new URLSearchParams(location.search).get('light')==='full';
  constructor(scene:Phaser.Scene,readonly f:Fixture){
    const [w,h]=f.lightSize;
    const field=scene.textures.createCanvas('arena-light-field',w,h);
    if(!field)throw Error('Missing light field texture');
    this.field=field;
    this.staticMap=scene.textures.get('static-light').getSourceImage() as HTMLImageElement;
    this.playerMask=scene.textures.get('player-field').getSourceImage() as HTMLImageElement;
    this.impactMask=scene.textures.get('impact-field').getSourceImage() as HTMLImageElement;
    this.direct=scene.add.image(0,0,'player-direct').setBlendMode(Phaser.BlendModes.ADD);
    this.flashes=Array.from({length:8},()=>scene.add.image(0,0,'impact-direct').setBlendMode(Phaser.BlendModes.ADD).setVisible(false));
    this.overlay=scene.add.image(0,0,'arena-light-field').setOrigin(0).setDisplaySize(f.width,f.height).setBlendMode(Phaser.BlendModes.MULTIPLY);
  }
  update(a:Arena,x:number,y:number){
    this.direct.setPosition(x,y);
    for(let i=0;i<this.flashes.length;i++){
      const l=a.lights[i],s=this.flashes[i];
      s.setVisible(!!l);
      if(l)s.setPosition(l.x,l.y).setAlpha(Math.max(0,Math.min(1,l.life/.18)));
    }
    // Direct light sprites remain frame-rate interpolated. Only the low-resolution
    // multiplicative field is rate limited; no simulation or input is affected.
    const now=performance.now();
    if(!this.fullRate&&now-this.lastRefresh<1000/30-0.5)return;
    const scale=this.f.lightSize[0]/this.f.width;
    const px=Math.trunc(x*scale),py=Math.trunc(y*scale);
    const rgb=ambientRGB(this.f.lightBase,a.ticks+1);
    const key=[...rgb,px,py,...a.lights.flatMap(l=>[Math.round(l.x*scale),Math.round(l.y*scale),Math.round(l.life*100)])].join(':');
    if(key===this.previous)return;
    this.previous=key;
    this.lastRefresh=now;
    const ctx=this.field.getContext();
    ctx.globalCompositeOperation='copy';ctx.globalAlpha=1;
    ctx.fillStyle='rgb('+rgb.join(',')+')';ctx.fillRect(0,0,this.f.lightSize[0],this.f.lightSize[1]);
    ctx.globalCompositeOperation='lighter';
    ctx.drawImage(this.staticMap,0,0);
    ctx.drawImage(this.playerMask,px-48,py-48);
    for(const l of a.lights){ctx.globalAlpha=Math.max(0,Math.min(1,l.life/.18));ctx.drawImage(this.impactMask,Math.round(l.x*scale)-16,Math.round(l.y*scale)-16)}
    ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';this.field.refresh();this.refreshes++;this.composeMs+=performance.now()-now;
  }
}
