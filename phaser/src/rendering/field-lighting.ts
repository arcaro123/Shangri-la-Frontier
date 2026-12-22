import type Phaser from 'phaser';

const KEY='field-glow-mask';
const SIZE=64;

/** Texture channels store coverage, not radiance: source-over compositing
 * retains background contrast even where different colours overlap. */
export function glowCoverage(dist:number){
  const t=Math.max(0,1-dist);
  return t*t*(3-2*t);
}

export function fieldLight(scene:Phaser.Scene,depth:number,origin=.5){
  if(!scene.textures.exists(KEY)){
    const mask=scene.textures.createCanvas(KEY,SIZE,SIZE)!;
    const ctx=mask.getContext(),data=ctx.createImageData(SIZE,SIZE);
    for(let y=0;y<SIZE;y++)for(let x=0;x<SIZE;x++){
      const i=4*(y*SIZE+x);
      data.data[i]=data.data[i+1]=data.data[i+2]=255;
      data.data[i+3]=Math.round(255*glowCoverage(Math.hypot(x+.5-SIZE/2,y+.5-SIZE/2)/(SIZE/2)));
    }
    ctx.putImageData(data,0,0);mask.refresh();
  }
  return scene.add.image(0,0,KEY).setOrigin(origin).setDepth(depth).setBlendMode('NORMAL');
}
