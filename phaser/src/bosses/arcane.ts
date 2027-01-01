import {signature} from './signatures';
import {clamp} from '../core/types';
import type {BossKit,Director} from './director';

function rest(b:Director){
  return b.e.hp>b.e.maxHp*.5 ? .9 : .55;
}

function bounds(b:Director):[number,number]{
  const [left,right]=b.arena,margin=3*b.a.f.tile;
  return [left+margin,right-margin];
}

// Each end of a teleport advances in discrete 40 ms steps. The first
// completely transparent frame is already at the new location.
function* fade(b:Director,steps:number,incoming:boolean){
  for(let i=0;i<steps;i++){
    b.alpha=Math.trunc(255*(incoming ? i/steps : 1-i/steps));
    yield .04;
  }
  if(incoming)b.alpha=255;
}

function* blink(b:Director){
  yield* fade(b,6,false);
  const [lo,hi]=bounds(b);
  for(let i=0;i<8;i++){
    const x=b.range(lo,hi);
    if(Math.abs(x-b.a.p.cx)>160){
      b.e.x=x-b.e.w/2;
      b.e.y=b.floor-b.e.h;
      break;
    }
  }
  yield* fade(b,6,true);
  yield .2;
}

function* ring(b:Director){
  const e=b.e,ghost=b.kind==='GhostBoss';
  if(ghost)e.vx=e.vy=0;
  if(b.distinct){
    if(ghost){
      // Three echoes expand from a frozen position; the last two are flanks,
      // not a second wave aimed at the player's new location.
      const aim=b.a.p.cx,tell=b.warn(.64);
      signature(b,'echo',aim,66,108,tell,.24);
      for(const d of [-1,1])signature(b,'echo',aim+d*108,62,108,tell+.48,.24);
      yield tell;b.a.cues.push('spell');
      yield .48;b.a.cues.push('spell');
      yield .54;
    }else{
      // The Mag's runes alternate a low band (jump) and a suspended band
      // (drop or stay low). They never activate together.
      const [lo,hi]=b.arena,mid=(lo+hi)/2,tell=b.warn(.78);
      signature(b,'rune',mid,hi-lo-16,28,tell,.20,b.floor);
      signature(b,'rune',mid,hi-lo-16,49,tell+.89,.21,b.floor-59);
      yield tell;b.swing=.3;b.a.cues.push('spell');
      yield .89;b.swing=.3;b.a.cues.push('spell');
      b.showOpening('Les runes s’apaguen',.68);yield .68;
    }
    return;
  }
  yield b.warn(.6);
  const count=ghost ? (e.hp<e.maxHp*.5 ? 16 : 12) : 14;
  const color=ghost ? [150,190,255] : [255,110,190];
  for(let wave=0;wave<2;wave++){
    const offset=wave*Math.PI/count;
    for(let i=0;i<count;i++)b.shoot(offset+i*2*Math.PI/count,ghost ? 210 : 230,9,color);
    b.a.cues.push(ghost ? 'shoot' : 'spell');
    yield .6;
  }
  yield ghost ? .3 : .2;
  if(!ghost)yield* blink(b);
}

function* dash(b:Director){
  const e=b.e,p=b.a.p;
  for(let i=0;i<2;i++){
    e.vx=e.vy=0;
    const aim=[p.cx,p.cy];
    yield b.warn(.45);
    const dx=(b.distinct?aim[0]:p.cx)-e.cx,dy=(b.distinct?aim[1]:p.cy)-e.cy,length=Math.hypot(dx,dy)||1;
    e.vx=dx/length*560;
    e.vy=dy/length*560;
    b.a.cues.push('dash');
    const start=e.time;
    if(b.distinct)b.hazard(()=>({x:e.x+e.w*.24,y:e.y+e.h*.26,w:e.w*.52,h:e.h*.48}),
      .27,e.spec.dmg,0,[156,207,249],'echo');
    yield ()=>!!e.hitWall||e.ground||e.hitCeiling||e.time>start+.7;
    e.vx=e.vy=0;
    yield .2;
  }
  yield .3;
}

function fan(b:Director,spread:number,step:number,speed:number,radius:number,color:number[]){
  const p=b.a.p,e=b.e,base=Math.atan2(p.cy-e.cy,p.cx-e.cx);
  for(let k=-spread;k<=spread;k++)b.shoot(base+k*step,speed,radius,color);
}

function* vanish(b:Director){
  const e=b.e;
  e.vx=e.vy=0;
  yield* fade(b,8,false);
  const [lo,hi]=bounds(b);
  e.x=clamp(b.a.p.cx+(b.random()<.5 ? -140 : 140),lo,hi)-e.w/2;
  e.y=b.floor-200;
  yield* fade(b,8,true);
  // The boss used to fire on the same tick it became fully visible.
  // Campaign players now get a discrete tell at its new position.
  if(b.distinct){
    const aim=b.a.p.cx,tell=b.warn(.62);
    // A tall apparition slashes the position it saw when it returned.
    signature(b,'echo',aim,96,162,tell,.26);
    yield tell;
    b.swing=.33;b.a.cues.push('spell');
    yield .26;
    b.showOpening('Mag exposat',.55);yield .55;
    return;
  }
  if(b.pace)yield b.warn(.52);
  for(let wave=0;wave<3;wave++){
    fan(b,1,.2,300,8,[190,215,255]);
    b.a.cues.push('shoot');
    yield .45;
  }
  if(b.pace){b.showOpening('Mag exposat',.55);yield .55;}else yield .3;
}

function* barrage(b:Director){
  if(b.distinct){
    // Three narrow, accelerating bolts along one direction, one strafe dodge
    // evades the lot. Alternating rune bands cover a different response.
    const {e,a}=b;
    const angle=Math.atan2(a.p.cy-e.cy,a.p.cx-e.cx);
    yield b.warn(.68);
    for(let i=0;i<3;i++){
      b.shoot(angle,255+i*67,8,[193,136,250]);
      a.cues.push('spell');yield .17;
    }
    b.showOpening('El mag baixa el bastó',.49);yield .49;
    return;
  }
  yield b.warn(.5);
  for(let wave=0;wave<3;wave++){
    fan(b,2,.22,260,9,[190,120,255]);
    b.a.cues.push('spell');
    yield .55;
  }
  yield .2;
  yield* blink(b);
}

function* summon(b:Director){
  yield b.warn(.7);
  const e=b.e;
  // The native check precedes the pair, so two surviving bats allow four.
  if(b.a.enemies.filter(other=>!other.dead&&other.summoner===e).length<3){
    for(const d of [-1,1])b.summon('Flyer',e.cx+d*70,e.cy,'petit');
    b.a.cues.push('boss');
  }
  yield .8;
  yield* blink(b);
}

export const arcane:Record<string,BossKit>={
  GhostBoss:{
    options:()=>['ring','dash','vanish'],
    rest,
    idle(b){
      b.face();
      const e=b.e,[lo,hi]=bounds(b);
      const tx=clamp(b.a.p.cx+Math.sin(e.time*.9)*200,lo,hi);
      // In campaign, move into jumping range after a cast. The original
      // comparison and practice controller retain their native hover height.
      const ty=b.floor-(b.pace?145:190)+Math.sin(e.time*2)*25;
      e.vx=clamp((tx-e.cx)*1.6,-200,200);
      e.vy=clamp((ty-e.cy)*2.5,-180,180);
    },
    actions:{ring,dash,vanish}
  },
  ArchMage:{
    options:b=>b.distinct?['barrage','ring','blink']:['barrage','ring','summon','blink'],
    rest,
    idle(b){b.face();b.e.vx=0},
    actions:{barrage,ring,summon,blink}
  }
};
