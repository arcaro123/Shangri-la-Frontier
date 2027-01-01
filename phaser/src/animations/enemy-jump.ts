import {clamp} from '../core/types';

type JumpInput={sheet:string;ground:boolean;flying:boolean;vy:number;state:string;
  pursuit?:{drop:boolean}|null;split?:boolean;age:number;stun:number};
export type EnemyJump={stage:'takeoff'|'rise'|'apex'|'descent'|'landing';style:'armored'|'light'|'spider'|'slime'|'ogre';cel:number};
const biped=(sheet:string)=>sheet==='golem'||sheet==='minotaur'||sheet==='knight'?'armored':'light';
const noJumpStates=new Set(['dead','bones','hurt','dizzy','stagger','appear','fade','hang','drop']);

/** Read-only view of real jumps, not random falling, flying or knockback.
 * Holds short distinct silhouettes during a jump arc, never an old pose
 * through a real attack, teleport or defeat. */
export class EnemyJumpFlow{
  private readonly memory={lastAir:false,landing:0};
  sample(s:JumpInput,dt:number,quiet:boolean):EnemyJump|undefined{
    const m=this.memory;
    if(quiet||s.flying||s.stun>0||noJumpStates.has(s.state)){
      m.lastAir=false;m.landing=0;return;
    }
    // Only an actual ogre leap may arrive here in a damaging ground attack.
    if(s.state==='land_attack'&&s.sheet!=='ogre'){m.lastAir=false;m.landing=0;return}
    const combatLeap=(s.sheet==='spider'||s.sheet==='slime')&&s.state==='air'||s.sheet==='ogre'&&s.state==='leap';
    const traversal=!!s.pursuit&&!s.pursuit.drop&&(s.state==='chase'||s.state==='idle');
    const splitHop=s.sheet==='slime'&&s.split&&s.age<.42&&!s.ground&&s.vy<70;
    const style:EnemyJump['style']=s.sheet==='spider'||s.sheet==='slime'||s.sheet==='ogre'?s.sheet:biped(s.sheet);
    if(!s.ground&&(combatLeap||traversal||splitHop||m.lastAir&&(s.state==='air'||s.state==='chase'||s.state==='idle'))){
      m.lastAir=true;m.landing=0;
      const limit=s.sheet==='spider'?340:s.sheet==='slime'?480:640;
      const q=clamp(s.vy/limit,-1,1);
      const stage=q<-.72?'takeoff':q<-.27?'rise':q<.25?'apex':'descent';
      const cel=stage==='takeoff'?0:stage==='rise'?1:stage==='apex'?2:q<.65?3:4;
      return {stage,style,cel};
    }
    if(!s.ground){m.lastAir=false;m.landing=0;return}
    if(m.lastAir){m.landing=style==='armored'||style==='slime'?.14:.109;m.lastAir=false}
    else m.landing=Math.max(0,m.landing-clamp(dt,0,.06));
    if(m.landing>0&&(s.state==='idle'||s.state==='recover'||s.state==='chase'||s.state==='land_attack'))
      return {stage:'landing',style,cel:m.landing>.06?5:6};
  }
}
