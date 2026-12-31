import type Phaser from 'phaser';
import type {Expedition} from '../world/expedition';

/** Iron uprights, recessed timber and brass guild seal. Closed and open
 * states differ in silhouette as well as color, including in dim sections. */
export function drawGuildHoist(g:Phaser.GameObjects.Graphics,run:Expedition,left:number,top:number){
  const open=run.hoistState.open;
  run.hoist?.forEach(([x,y],i)=>{
    if(x<left-32||x>left+672||y<top-12||y>top+436)return;
    const rect=(color:number,dx:number,dy:number,w:number,h:number)=>g.fillStyle(color).fillRect(x+dx,y+dy,w,h);
    rect(0x282123,-23,-73,46,16);
    rect(0x40353a,-16,-78,32,12);
    rect(0x6d5350,-16,-78,32,3);
    rect(0x201c22,-10,-74,20,12);
    rect(0xb49565,-7,-72,14,9);
    rect(0x705543,-5,-69,10,7);
    rect(0xe4bd7d,-4,-70,8,2);
    rect(0x272329,-2,-66,4,10);
    rect(0x66544a,-21,-73,7,18);
    rect(0x66544a,14,-73,7,18);
    rect(0x9a7761,-20,-71,2,11);
    rect(0x9a7761,15,-71,2,11);
    rect(0x231b1a,-24,-10,48,9);
    rect(0x725440,-23,-10,46,3);
    rect(0x211c1d,-21,-58,42,49);
    rect(0x413537,-16,-53,32,45);
    rect(0x292a30,-23,-56,6,46);
    rect(0x292a30,17,-56,6,46);
    rect(0x665954,-23,-55,2,43);
    rect(0x665954,17,-55,2,43);
    rect(0x8c6b51,-21,-59,42,5);
    rect(0x524344,-16,-29,32,4);
    if(open){
      rect(0x171820,-15,-50,30,39);
      rect(0x3f3c3b,-11,-49,3,33);
      rect(0x66513b,7,-50,3,35);
      rect(0x8b684c,-16,-13,32,4);
    }else{
      for(const dx of [-13,-5,3,11])rect(0x827270,dx,-51,3,38);
      rect(0x5c4d48,-16,-44,32,4);
      rect(0x755745,-16,-24,32,5);
      rect(0x9b6845,-3,-30,6,9);
    }
    const bx=i?22:-29;
    rect(0x242126,bx,-48,11,15);
    rect(0xb28b58,bx+1,-47,9,13);
    rect(0x76513b,bx+2,-45,7,9);
    g.fillStyle(0xd3ac68).fillTriangle(x+bx+2,y-39,x+bx+5,y-44,x+bx+8,y-39);
    rect(0x362b2d,bx+3,-39,5,2);
    rect(open?0x9ecbc1:0xcf9863,-3,-56,6,2);
    rect(0xc9a372,-20,-57,2,2);
    rect(0xc9a372,18,-57,2,2);
    rect(0x9f8164,-21,-15,2,2);
    rect(0x9f8164,19,-15,2,2);
  });
}
