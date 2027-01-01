import type Phaser from 'phaser';
import kingArmorURL from './art/king-standing.png?url';

export const kingArmorKey='king-standing-art';
export function preloadKingArmor(scene:Phaser.Scene){
  scene.load.image(kingArmorKey,kingArmorURL);
}

/** Keep the same armor across phases; reflected ambers/cool light tint
 * only the existing material, not the silhouette, hitbox or cast sockets. */
export function tintKingArmor(data:Uint8ClampedArray,phase:number){
  if(phase<=1)return data;
  for(let i=0;i<data.length;i+=4){
    if(!data[i+3])continue;
    const r=data[i],g=data[i+1],b=data[i+2];
    // Warm bronze highlights take a little ambient reflected light. Deep
    // burgundy cloth and near-black crevices retain their original color.
    const metal=Math.max(0,Math.min(1,(r-g-3)/16))*Math.max(0,Math.min(1,(g-b+7)/23));
    const bright=Math.max(0,Math.min(1,(g-34)/105)),w=metal*bright;
    data[i]+=Math.round(w*(phase===2?9:-7));
    data[i+1]+=Math.round(w*(phase===2?3:6));
    data[i+2]+=Math.round(w*(phase===2?-2:17));
  }
  return data;
}
