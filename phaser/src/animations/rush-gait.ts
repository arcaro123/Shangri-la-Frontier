/** Cosmetic only: select actual grounded attacks, not knockback, flying
 * dashes, retreats or ordinary walking. */
export type RushKind='ogre'|'knight'|'minotaur';
export type RushInput={sheet:string;action?:string|null;state:string;ground:boolean;flying:boolean;dead:boolean;
  vx:number;face:number;tele?:number;stun:number};
export function rushKind(s:RushInput):RushKind|undefined{
  if(!s.ground||s.flying||s.dead||s.stun>0||(s.tele??0)>0||s.vx*s.face<180)return;
  if(s.sheet==='minotaur'&&s.state==='charge')return 'minotaur';
  if(s.sheet==='ogre'&&(s.state==='charge'||s.action==='charge'||s.action==='swipe'))return 'ogre';
  if(s.sheet==='knight'&&(s.action==='bash'||s.action==='combo'))return 'knight';
}

export class RushGait{
  private kind?:RushKind;
  private face=0;
  private x=0;
  private travel=0;
  sample(kind:RushKind,face:number,x:number,height:number,count:number){
    const moved=(x-this.x)*face;
    if(this.kind!==kind||this.face!==face||moved< -2||moved>100)this.travel=0;
    else this.travel+=Math.max(0,moved);
    this.kind=kind;this.face=face;this.x=x;
    const stride=Math.max(54,height*.89),phase=(this.travel/stride)%1;
    return {index:Math.min(count-1,Math.floor(phase*count)),phase};
  }
}
