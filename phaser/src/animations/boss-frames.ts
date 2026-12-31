import {clamp} from '../core/types';
import type {MotionBeat} from '../bosses/motion-beats';

export const BOSS_FPS=8;
export const bossTick=(seconds:number)=>Math.floor((seconds+1e-8)*BOSS_FPS);
type Joint=readonly [number,number];
export type Deltas=Partial<Record<'head'|'jaw'|'neck'|'wing'|'tip'|'tail'|'tailTip'|'hip'|'chest'|'shoulder'|'front'|'rearShoulder'|'rearPaw'|'back'|
  'crown'|'claw'|'elbow'|'staff'|'staffHand'|'cape'|'capeTip'|'leg'|'knee',Joint>>;
export type BossKind='dragon'|'king';
export type BossFrameInput={kind:BossKind;time:number;age:number;vx:number;vy:number;ground:boolean;dead:boolean;
  action:string|null;motion?:MotionBeat;tele:number;tell:number;swing:number;recoverUntil:number;phaseChange:number;
  script:boolean;flash:number;reduced?:boolean};
type Drawing={id:string;pose:Deltas;tilt:number};
const q=(v:number)=>clamp(v,0,1);
const blend=(v:number)=>v*v*(3-2*v);
const TAU=Math.PI*2;
/** Reach on the swing half and sweep back along the ground on the stance half. */
const gait=(t:number,speed:number,phase=0):Joint=>{
  const pulse=t*TAU+phase;
  return [Math.cos(pulse)*speed,-Math.pow(Math.max(0,Math.sin(pulse)),1.6)*speed*.72];
};

type Score=readonly [Deltas,Deltas,Deltas];
// Each part has its own key drawings. Examples: the dragon's jaw opens
// without pulling the horns, and the king's staff arcs while the crown
// advances only a few pixels. No whole-sprite squash is used.
const dragon:Record<string,Score>={
  leap:[
    {head:[-8,6],jaw:[-8,7],neck:[-5,6],wing:[8,14],tip:[16,16],hip:[-5,7],front:[0,0],back:[-1,0],tail:[-5,4],tailTip:[-6,1]},
    {head:[4,-11],jaw:[7,-10],neck:[2,-8],wing:[-4,-20],tip:[-12,-24],hip:[0,-4],front:[-12,-13],back:[10,-12],tail:[-10,6],tailTip:[-7,8]},
    {head:[6,5],jaw:[10,9],neck:[4,4],wing:[6,11],tip:[14,8],hip:[0,4],front:[7,1],back:[-5,1],tail:[-6,3],tailTip:[-9,1]}],
  combo:[
    {head:[-16,-11],jaw:[-16,-9],neck:[-12,-6],chest:[-13,-1],shoulder:[-12,-9],front:[-17,-27],wing:[-13,-11],tip:[-18,-16],hip:[-7,1],back:[-3,0],tail:[-4,8],tailTip:[-13,1]},
    {head:[17,11],jaw:[14,16],neck:[18,7],chest:[18,2],shoulder:[23,-5],front:[34,-20],wing:[15,-8],tip:[3,-5],hip:[7,-3],back:[-6,1],tail:[-10,-2],tailTip:[-17,-10]},
    {head:[6,19],jaw:[6,22],neck:[9,11],chest:[9,5],shoulder:[17,9],front:[20,5],wing:[8,13],tip:[12,11],back:[-3,0],tail:[-4,5],tailTip:[-5,6]}],
  breath:[
    {head:[-8,-12],jaw:[-7,-3],neck:[-4,-8],wing:[5,-6],tip:[8,5],hip:[-4,1],front:[-1,0],tail:[-8,-5]},
    {head:[15,-5],jaw:[16,17],neck:[13,-3],chest:[8,-3],shoulder:[2,-2],wing:[-9,5],tip:[-14,13],hip:[-5,0],back:[0,0],tailTip:[-11,-9]},
    {head:[4,2],jaw:[1,6],neck:[0,2],wing:[1,6],tip:[4,9],tail:[-3,-2]}],
  crystal_rain:[
    {head:[1,-17],jaw:[4,-9],neck:[3,-10],wing:[-11,-13],tip:[-13,-14],hip:[-2,0],tailTip:[-4,-14]},
    {head:[7,-20],jaw:[8,-10],neck:[5,-9],wing:[-3,-16],tip:[-14,-19],front:[-4,-7],tail:[-4,-11],tailTip:[-11,-12]},
    {head:[-3,3],neck:[-2,3],wing:[7,9],tip:[7,12],front:[0,0],tailTip:[-4,3]}],
};
const king:Record<string,Score>={
  aimed:[
    {crown:[-3,0],claw:[-15,-5],elbow:[-11,-2],staff:[-11,-1],staffHand:[-7,3],cape:[-8,7],capeTip:[-11,4]},
    {crown:[4,1],claw:[33,-12],elbow:[17,-13],staff:[5,-2],staffHand:[4,0],cape:[-9,3],capeTip:[-17,-2]},
    {crown:[1,2],claw:[4,5],elbow:[3,3],cape:[-3,8],capeTip:[-9,5]}],
  dive:[
    {crown:[0,-8],claw:[-11,-17],elbow:[-10,-9],staff:[-4,-10],staffHand:[6,-8],cape:[3,14],capeTip:[15,21],leg:[-7,-11],knee:[-9,-15]},
    {crown:[9,17],claw:[-9,17],elbow:[-15,12],staff:[-13,-8],staffHand:[-10,3],cape:[-12,-16],capeTip:[-20,-24],leg:[-12,-7],knee:[-13,1]},
    {crown:[7,13],claw:[16,11],elbow:[8,9],staff:[-8,13],staffHand:[1,10],cape:[10,7],capeTip:[0,14],leg:[-7,5],knee:[2,8]}],
  orbs:[
    {crown:[-4,-4],claw:[-7,-12],elbow:[-7,-8],staff:[8,-13],staffHand:[3,-2],cape:[-5,4],leg:[0,-7]},
    {crown:[1,-8],claw:[22,-32],elbow:[12,-18],staff:[-17,-11],staffHand:[-16,-4],cape:[-12,-1],capeTip:[-15,8],leg:[1,4]},
    {crown:[3,3],claw:[10,-3],elbow:[7,0],staff:[-8,4],cape:[-11,5],capeTip:[-12,9],leg:[0,-2]}],
  spikes:[
    {crown:[-2,0],staff:[13,-16],staffHand:[10,-15],claw:[-8,-4],cape:[-5,6],capeTip:[-10,7]},
    {crown:[2,11],staff:[-8,20],staffHand:[-2,13],claw:[14,24],elbow:[10,15],cape:[-8,-3],capeTip:[-13,-2],knee:[2,8]},
    {crown:[-1,3],staff:[-4,8],staffHand:[-2,5],claw:[4,14],elbow:[5,6],cape:[2,3]}],
  crown:[
    {crown:[-2,-6],staff:[15,-17],staffHand:[12,-10],claw:[-9,-20],elbow:[-6,-10],cape:[3,4],capeTip:[12,10]},
    {crown:[3,-9],staff:[-2,-18],staffHand:[5,-10],claw:[18,-24],elbow:[10,-13],cape:[-13,-3],capeTip:[-15,-8],leg:[-6,5]},
    {crown:[2,5],staff:[-6,8],staffHand:[-3,3],claw:[14,2],elbow:[5,3],cape:[-10,1],capeTip:[-15,9]}],
};
export const bossAttackClips={dragon:Object.freeze(Object.keys(dragon)),king:Object.freeze(Object.keys(king))};

const mix=(a:Deltas,b:Deltas,t:number)=>{
  const out:Deltas={};
  for(const k of new Set([...Object.keys(a),...Object.keys(b)]) as Set<keyof Deltas>){
    const from=a[k]??[0,0],to=b[k]??[0,0];out[k]=[from[0]+(to[0]-from[0])*t,from[1]+(to[1]-from[1])*t];
  }
  return out;
};
const multiply=(a:Deltas,x:number)=>mix({},a,x);
const turn=(s:BossFrameInput,a:number)=>s.kind==='dragon'
  ? {neck:[-3,1],head:[-6,1],tail:[-5,0],tailTip:[-10,1],wing:[2,-2]} as Deltas
  : {crown:[-2,0],cape:[-6*a,2],capeTip:[-12*a,4],staff:[-4,0],claw:[4,0]} as Deltas;

export function bossKeyDrawing(s:BossFrameInput,tick=bossTick(s.time)):Drawing{
  const time=tick/BOSS_FPS, d=s.kind==='dragon',amp=s.reduced?.68:1;
  const drawing=(id:string,p:Deltas,tilt=0):Drawing=>({id,pose:multiply(p,amp),tilt:tilt*amp});
  const cadence=(tick%8)/8*Math.PI*2;
  const breath=Math.sin(cadence),cycle=Math.sin(cadence*2);
  if(s.dead){
    const age=Math.floor((s.age+1e-8)*BOSS_FPS)/BOSS_FPS;
    const fall=blend(q((age-.06)/.92));
    const lag=Math.sin(Math.PI*q((age-.20)/.96))*(1-fall*.55);
    // The existing death atlas contributes the main collapse. These authored
    // poses let the wing tips, cranium or loose cape lag behind the torso.
    return drawing('death',multiply(d?{wing:[7,25],tip:[14-9*lag,31+7*lag],head:[15,24],jaw:[19,27+5*lag],chest:[4,14],shoulder:[10,11],front:[15,5],tailTip:[-9,4]}
      :{crown:[-8,20],staff:[-24,28],claw:[20,18],cape:[10,20],capeTip:[22+12*lag,16-9*lag],knee:[-7,-5]},fall),(d?14:35)*fall);
  }
  if(s.phaseChange>0){
    const lift=Math.sin(Math.PI*q(1-s.phaseChange/.95));
    return drawing('phase',multiply(d?{head:[4,-14],wing:[-7,-15],tip:[-16,-17],tailTip:[-8,8]}
      :{crown:[1,-5],staff:[-13,-13],claw:[15,-9],cape:[-13,2],capeTip:[-17,7]},lift));
  }
  const score=s.action?(d?dragon:king)[s.action]:undefined;
  const clockError=Math.max(0,s.time-time),beat=s.motion;
  const beatT=beat?q((time-beat.start)/beat.duration):1;
  const release=bossCastRelease(s.kind,s.action,beat);
  if(score){
    const [prepare,hit,settle]=score;
    if(beat&&beatT<1&&beat.kind==='impact')
      return drawing(s.action+':land',mix(d?settle:{...settle,crown:[4,22],elbow:[5,16],claw:[17,19],knee:[14,-8],leg:[-7,-11],cape:[9,-8],capeTip:[-13,-18]}, {},blend(q(beatT*1.12))),d?0:21*(1-beatT));
    if(beat&&beatT<1&&s.action==='dive'){
      if(beat.kind==='rise')return drawing('dive:rise',mix(prepare,turn(s,1),blend(beatT*.55)),-15);
      if(beat.kind==='suspend')return drawing('dive:hang',mix(prepare,hit,blend(.2+beatT*.65)),-11);
      if(beat.kind==='plunge')return drawing('dive:plunge',mix(hit,settle,blend(q(beatT*1.35))*.50),26+18*q(Math.abs(s.vy)/650));
    }
    if(beat&&beatT<1&&['strike','breath','cast','rise'].includes(beat.kind)){
      const alternate=s.action==='combo'&&beat.accent%2===1;
      const attack=alternate?{...hit,front:[15,-6] as Joint,shoulder:[8,-4] as Joint,rearShoulder:[30,-11] as Joint,rearPaw:[33,-37] as Joint,wing:[-11,-4] as Joint}:hit;
      if(release&&time-beat.start<.115)return drawing(s.action+':release',release.pose);
      if(s.action==='leap'){
        const glide=s.vy>120?{...hit,head:[9,1] as Joint,front:[6,-3] as Joint,wing:[-8,-10] as Joint}:hit;
        return drawing('leap:air',mix(attack,glide,blend(beatT)));
      }
      // Contact is decisive; paws, tail and cape then carry momentum instead
      // of holding the same extended pose and snapping back to rest.
      const arc=blend(q((beatT-.16)/.84));
      const lag=(start:number,end:number)=>Math.sin(Math.PI*q((arc-start)/(end-start)));
      // Separate weight transfer: near forelimb brakes first, the rear limb
      // follows, and the light wing tip / mantle catches up last.
      const follow: Deltas=d
        ? {...settle,wing:[(settle.wing?.[0]??0)+6*lag(.12,.77),(settle.wing?.[1]??0)+12*lag(.11,.88)],
            tip:[(settle.tip?.[0]??0)+5*lag(.31,.98),(settle.tip?.[1]??0)+11*lag(.25,1)],
            tailTip:[(settle.tailTip?.[0]??0)-11*lag(.21,1),(settle.tailTip?.[1]??0)+6*lag(.31,1)],
            rearPaw:alternate?[(settle.rearPaw?.[0]??0)+14*lag(.08,.75),(settle.rearPaw?.[1]??0)-9*lag(.09,.74)]:settle.rearPaw??[0,0]}
        : {...settle,cape:[(settle.cape?.[0]??0)-5*lag(.08,.78),(settle.cape?.[1]??0)+3*lag(.12,.82)],
            capeTip:[(settle.capeTip?.[0]??0)-12*lag(.24,1),(settle.capeTip?.[1]??0)+10*lag(.24,1)],
            staffHand:[(settle.staffHand?.[0]??0)+3*lag(.07,.75),(settle.staffHand?.[1]??0)-4*lag(.09,.76)]};
      const pulse=mix(attack,follow,arc);
      return drawing(s.action+':hit',pulse,s.action==='combo'?(alternate?-10:11)*(1-beatT):0);
    }
    if(s.tele>0){
      const load=blend(q(1-(s.tele+clockError)/Math.max(s.tell,s.tele,.01)));
      return drawing(s.action+':prep',multiply(prepare,load),s.action==='combo'?-13*load:0);
    }
    if(s.script||s.recoverUntil>time){
      const after=beat?q(1-(time-beat.start-beat.duration)/.65):q((s.recoverUntil-time)/.32);
      return drawing(s.action+':recover',multiply(settle,after));
    }
  }
  if(s.flash>0)return drawing('hurt',multiply(turn(s,1),1.25));
  const move=q(Math.hypot(s.vx,s.vy)/(d?125:170));
  if(move>.06){
    const front=gait(time,21),back=gait(time,17,Math.PI),overlap=Math.sin(cadence-.85);
    const airborne=clamp(-s.vy/500,-1,1),flap=Math.sin(cadence*2-.45);
    const p=d
      ?s.ground?{front,back,rearPaw:gait(time,13,Math.PI*.78),
        shoulder:[front[0]*.32,front[1]*.32],chest:[cycle*3,breath*3],hip:[cycle*2,-breath*2],
        neck:[cycle*2,breath*2],wing:[cycle*4,overlap*5],tip:[cycle*6,overlap*8],
        tail:[-breath*5,overlap*5],tailTip:[-overlap*8,Math.sin(cadence-1.6)*7]} as Deltas
      :{front:[-7,-5+airborne*5],back:[5,-7],wing:[-2,flap*10-airborne*7],
        tip:[-5,Math.sin(cadence*2-1.2)*17-airborne*12],head:[airborne*3,-airborne*5],
        neck:[airborne*2,-airborne*3],tail:[-breath*4,overlap*5],tailTip:[-overlap*8,Math.sin(cadence-1.6)*9]} as Deltas
      :{crown:[1,breath*2],staff:[cycle*3,breath*4],claw:[3,cycle*4],cape:[-10,breath*7],
         capeTip:[-16+cycle*4,breath*11],leg:[-5,cycle*6],knee:[-7,breath*7]} as Deltas;
    return drawing('travel',multiply(p,.30+.70*move),d?cycle*2:-10*move+breath*3);
  }
  return drawing('idle',d?{neck:[0,breath*2],wing:[0,breath*3],tip:[1,breath*5],tailTip:[cycle*3,breath*2]}
    :{crown:[0,breath*2],claw:[0,cycle*2],cape:[0,breath*3],capeTip:[cycle*4,breath*5]});
}

/** Shared release key drawing: the renderer and projectile use the same cel and socket. */
export function bossCastRelease(kind:BossKind,action:string|null,beat?:MotionBeat){
  if(kind==='dragon'&&action==='breath'&&beat?.kind==='breath')
    return {pose:dragon.breath[1],role:'attack' as const,index:0,socket:'mouth' as const};
  if(kind==='king'&&(action==='aimed'||action==='orbs')&&beat?.kind==='cast')
    return {pose:king[action][1],role:'attack' as const,index:2,socket:'hand' as const};
}
