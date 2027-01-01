import {clamp} from '../core/types';

type Profile={mass:number;stride:number;lean:number;step:number;plant:number;air:number;follow:number};
export const enemyTransitionProfiles={
  skeleton:{mass:.76,stride:140,lean:2.8,step:.014,plant:.033,air:1.55,follow:2.45},
  knight:{mass:1.4,stride:133,lean:1.75,step:.01,plant:.047,air:.85,follow:1.5},
  archer:{mass:.75,stride:128,lean:2.45,step:.011,plant:.031,air:1.4,follow:1.15},
  mage:{mass:.72,stride:122,lean:1.25,step:.006,plant:.016,air:.9,follow:.68},
  golem:{mass:1.54,stride:110,lean:1.4,step:.016,plant:.06,air:.8,follow:1.3},
  ogre:{mass:1.53,stride:150,lean:2.6,step:.018,plant:.06,air:1.55,follow:2.15},
  minotaur:{mass:1.32,stride:188,lean:3.55,step:.013,plant:.05,air:1.7,follow:2.8},
  bat:{mass:.54,stride:245,lean:5,step:.018,plant:0,air:4.7,follow:3.2},
  spider:{mass:.68,stride:160,lean:1.2,step:.019,plant:.038,air:1,follow:.86},
  slime:{mass:.8,stride:125,lean:.7,step:.04,plant:.1,air:1.1,follow:.46},
} satisfies Record<string,Profile>;

type Posture={x:number;y:number;sx:number;sy:number;angle:number};
type AttackPosture=Omit<Posture,'angle'>;
type Input={
  sheet:string;face:number;vx:number;vy:number;ground:boolean;flying:boolean;cycle:number|null;
  walking:boolean;settled:boolean;wall:number;attack:AttackPosture;
};
const neutral:Posture={x:0,y:0,sx:1,sy:1,angle:0};
const mix=(from:number,to:number,q:number)=>from+(to-from)*q;
const ease=(v:number)=>v*v*(3-2*v);
const near=(v:number,base:number)=>Math.abs(v-base)<.00025?base:v;

/** Render time only. Ease around the existing sprite cels and never hold a
 * facing or a frame past the simulation's attack. All ground squash is up
 * from the bottom pivot. Spawns/teleports do not synthesize a landing. */
export class EnemyTransition{
  private pose=neutral;
  private planted=0;
  private brake=0;
  private brakeDir=0;
  private previous:Pick<Input,'ground'|'vx'|'vy'|'face'|'flying'>|null=null;

  sample(s:Input,dt:number,clear=false):Posture{
    if(clear){
      this.planted=this.brake=this.brakeDir=0;this.previous=null;
      return this.pose=neutral;
    }
    const p=(enemyTransitionProfiles as Record<string,Profile>)[s.sheet]??enemyTransitionProfiles.skeleton;
    const prev=this.previous;
    const pace=clamp(s.vx/p.stride,-1,1);
    const air=!s.ground||s.flying;
    const d=clamp(dt,0,.06);

    this.planted=Math.max(0,this.planted-d/(.16*p.mass));
    this.brake=Math.max(0,this.brake-d/(.12*p.mass));
    if(!air&&prev&&!prev.flying){
      if(!prev.ground&&prev.vy>75)this.planted=clamp(prev.vy/440,.17,1);
      const oldDir=Math.sign(prev.vx);
      // A retreat can face the player continuously; follow velocity only
      // when physically reversing, not when playing the mirrored backstep.
      if(prev.ground&&s.walking&&Math.abs(prev.vx)>26&&
        (s.face!==prev.face||pace*oldDir<-.08||s.wall*oldDir>0)){
        this.brake=clamp(Math.abs(prev.vx)/p.stride,.2,1);
        this.brakeDir=oldDir;
      }
    }
    this.previous={ground:s.ground,vx:s.vx,vy:s.vy,face:s.face,flying:s.flying};
    if(air){this.brake=0;this.planted=0}
    const plant=ease(this.planted),braking=ease(this.brake);
    const phase=s.cycle===null?0:s.cycle*Math.PI*2;
    const step=s.walking&&s.cycle!==null?(1-Math.cos(phase*2))/2:0;
    const vertical=clamp(s.vy/(s.flying?390:530),-1,1);
    const travel=s.walking||air;
    const bank=travel?(s.wall?0:pace)*p.lean:0;
    const pitch=air?vertical*s.face*p.air:0;
    const drive=s.attack.x*s.face;
    // Filter the small attack transform across phase boundaries, separately
    // from the hit/shot timing and the original wind-up pose progression.
    const blend=1-Math.exp(-d*(s.settled?37:30)/p.mass);
    const target={
      x:s.attack.x+braking*this.brakeDir*.9,
      y:air?s.attack.y+(s.flying&&s.walking&&s.cycle!==null?Math.sin(phase)*.7:0):0,
      sx:s.attack.sx+(plant+braking*.38)*p.plant*.53,
      sy:s.attack.sy-(plant+braking*.38)*p.plant-(air?0:step*p.step*Math.abs(pace))
        +(air?(s.flying&&s.walking&&s.cycle!==null?Math.sin(phase)*p.step:Math.abs(vertical)*p.step):0),
      angle:bank*(1-braking)+pitch-braking*this.brakeDir*p.lean*.72
        +clamp(drive/2.5,-1,1)*s.face*p.follow,
    };
    return this.pose={
      x:near(mix(this.pose.x,target.x,blend),0),
      y:air?near(mix(this.pose.y,target.y,blend),0):0,
      sx:near(mix(this.pose.sx,target.sx,blend),1),
      sy:near(mix(this.pose.sy,target.sy,blend),1),
      angle:near(mix(this.pose.angle,target.angle,blend),0),
    };
  }
}
