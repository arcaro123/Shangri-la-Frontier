import type Phaser from 'phaser';

/** The same neutral warning for any wind-up. No targeting or timing gauge;
 * the attack's actual animation/effect still begins at its simulation cue. */
export function drawAttackSignal(g:Phaser.GameObjects.Graphics,footX:number,headY:number){
  const x=Math.round(footX),y=Math.round(headY-26);
  g.fillStyle(0x171421,.96).fillRoundedRect(x-9,y-10,18,20,3)
    .lineStyle(1,0xffd18c,.92).strokeRoundedRect(x-9,y-10,18,20,3)
    .fillStyle(0xffe6a1).fillRect(x-1,y-6,3,7).fillRect(x-1,y+4,3,3);
}
