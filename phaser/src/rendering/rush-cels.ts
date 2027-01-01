import Phaser from 'phaser';
import type {Pose} from '../animations/poses';
import type {RushKind} from '../animations/rush-gait';

const S=128;
const cut:Record<RushKind,number>={ogre:85,knight:84,minotaur:85};
const brace:Record<RushKind,number>={ogre:4,knight:2,minotaur:2};

/** Keep the attack's weapon and shoulders, but use the authored stepping
 * legs. A small local lean stops at the waist; the actor never tilts or slides. */
export class RushCels{
  private readonly cache=new Map<string,Pose>();
  constructor(private readonly textures:Phaser.Textures.TextureManager){}
  destroy(){for(const key of this.cache.keys())this.textures.remove(key)}
  frame(step:Pose,kind:RushKind):Pose|undefined{
    const id='vortex-rush-'+step.sheet.replaceAll('/','-')+'-'+step.index;
    const cached=this.cache.get(id);
    if(cached)return {...cached,scale:step.scale,scaleY:step.scaleY};
    const walk=this.textures.getFrame(step.sheet,step.index);
    const attackSheet=step.sheet.replace(/_walk$/,'_attack');
    if(!this.textures.exists(attackSheet))return;
    const attack=this.textures.getFrame(attackSheet,brace[kind]);
    if(!walk||!attack||walk.cutWidth!==S||attack.cutWidth!==S||walk.cutHeight!==S||attack.cutHeight!==S)return;
    const tex=this.textures.createCanvas(id,S,S);
    if(!tex)return;
    tex.setFilter(Phaser.Textures.FilterMode.NEAREST);
    const c=tex.context,waist=cut[kind],lead=kind==='minotaur'?-1:1;
    // The leg frame is the only layer below the belt. Feet retain the
    // palette and silhouette of the game's original animation.
    c.drawImage(walk.source.image as CanvasImageSource,walk.cutX,walk.cutY+waist,S,S-waist,0,waist,S,S-waist);
    const bob=Math.round(Math.abs(Math.sin(step.index/13*2*Math.PI)));
    for(let y=0;y<waist;y++){
      const bend=Math.max(0,Math.min(1,(waist-y)/34));
      const x=lead*Math.round(3*bend);
      const row=y+Math.round(bob*bend);
      c.drawImage(attack.source.image as CanvasImageSource,attack.cutX,attack.cutY+row,S,1,x,y,S,1);
    }
    const pixels=c.getImageData(0,0,S,S).data;
    let foot=S-1;
    while(foot>waist&&!pixels.subarray(foot*S*4,(foot+1)*S*4).some((v,i)=>i%4===3&&v>32))foot--;
    tex.refresh();
    const out:Pose={...step,sheet:id,index:0,anchor:[step.anchor[0],(foot+1)/S]};
    this.cache.set(id,out);
    return out;
  }
}
