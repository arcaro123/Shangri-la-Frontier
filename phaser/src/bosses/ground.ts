import {clamp} from '../core/types';
import type {BossKit,Director} from './director';

// Mini.rest_time precedes the per-guardian minimum applied by the director.
function rest(b:Director){return b.e.hp>b.e.maxHp*.5 ? .9 : .55}

function approachPlayer(b:Director,distance:number,speed:number){
  b.face();
  b.e.vx=Math.abs(b.a.p.cx-b.e.cx)>distance?b.e.face*speed:0;
}

function melee(b:Director,w:number,h:number,life:number,color:number[]){
  const {e}=b;
  // The box follows the body for the whole strike, including a moving bash.
  b.hazard(()=>({x:e.cx+(e.face>0?0:-w),y:e.y+e.h-h-4,w,h}),life,e.spec.dmg,0,color);
}

function waves(b:Director,speed:number,color:number[]){
  const {e,a}=b;
  a.impact(e.cx,e.y+e.h);
  for(const d of [-1,1]){
    const wave=a.shot(e.cx+d*e.w*.45,e.y+e.h-14,d*speed,0,e.spec.dmg,160,true,38,26,1.8,'wave');
    if(wave)wave.color=color;
  }
}

function* jump(b:Director,vy:number,flight:number,target=b.a.p.cx){
  const {e}=b;
  e.vy=vy;
  e.vx=clamp((target-e.cx)/flight,-460,460);
  e.ground=false;
  yield .15;
  yield ()=>e.ground;
  e.vx=0;
}

export const ground:Record<string,BossKit>={
  GolemBoss:{
    options:()=>['slam','throw','punch'],
    rest,
    idle:b=>approachPlayer(b,130,55),
    actions:{
      *slam(b){
        yield b.warn(.9);
        b.swing=.35;
        b.a.cues.push('explode');
        waves(b,320,[220,200,160]);
        // In the campaign, pillars are a separate telegraphed pattern.
        // Never stack them with this shockwave and close the escape route.
        if(!b.pace)for(const offset of [0,-110,110]){
          const x=b.a.p.cx+offset,y=b.floor;
          b.hazard(()=>({x:x-26,y:y-320,w:52,h:320}),.25,b.e.spec.dmg,.9,[200,180,140]);
        }
        yield 1.4;
      },
      *throw(b){
        const {a,e}=b;
        yield b.warn(.6);
        for(let i=0;i<(b.pace?2:3);i++){
          const t=.95+.1*i,y=e.cy-30;
          const vx=(a.p.cx-e.cx)/t,vy=(a.p.cy-y-.5*900*t*t)/t;
          const rock=a.shot(e.cx,y,vx,vy,e.spec.dmg,160,true,30,30,3,'bullet');
          if(rock){rock.grav=900;rock.color=[160,150,140]}
          a.cues.push('shoot');
          b.swing=.2;
          yield b.pace ? .72 : .5;
        }
        yield .4;
      },
      *punch(b){
        b.face();
        yield b.warn(.65);
        b.swing=.25;
        b.a.cues.push('heavy');
        melee(b,120,90,.22,[230,210,170]);
        yield .9;
      }
    }
  },
  SpiderQueen:{
    options:()=>['web','pounce','summon'],
    rest,
    idle(b){
      approachPlayer(b,90,130);
      if(b.e.hitWall)b.e.vy=-420;
    },
    actions:{
      *web(b){
        b.face();
        yield b.warn(.5);
        for(let i=0;i<2;i++){
          const angle=Math.atan2(b.a.p.cy-b.e.cy,b.a.p.cx-b.e.cx);
          for(let k=-2;k<=2;k++)b.shoot(angle+k*.2,300,9,[225,225,242]);
          b.a.cues.push('shoot');
          yield .55;
        }
        yield .3;
      },
      *pounce(b){
        b.face();
        const aim=b.a.p.cx;
        yield b.warn(.45);
        yield* jump(b,-560,.75,b.pace?aim:undefined);
        waves(b,300,[200,200,230]);
        if(b.pace){
          yield .18; // Let the two crests move away from the contact point.
          b.showOpening('La reina es refà',.32);
          yield .32;
        }else yield .5;
      },
      *summon(b){
        yield b.warn(.6);
        // Native removes dead actors each tick. The arena retains their corpses.
        const spiders=b.a.enemies.filter(e=>!e.dead&&!e.spec.boss&&e.spec.sheet==='spider');
        if(spiders.length<4){
          const [left,right]=b.arena,margin=3*b.a.f.tile;
          for(const d of [-1,1]){
            const x=clamp(b.e.cx+d*90,left+margin,right-margin);
            b.summon('Spider',x,b.floor,'petit');
          }
          b.a.cues.push('boss');
        }
        yield .9;
      }
    }
  },
  BlackKnight:{
    options:()=>['combo','bash','leap'],
    rest,
    idle:b=>approachPlayer(b,100,90),
    actions:{
      *combo(b){
        for(let i=0;i<3;i++){
          b.face();
          yield b.warn(.36);
          b.e.vx=b.e.face*420;
          b.swing=.2;
          b.a.cues.push('slash');
          melee(b,104,76,.18,[255,200,170]);
          yield .2;
          b.e.vx=0;
          yield .15;
        }
        yield .3;
      },
      *bash(b){
        b.face();
        yield b.warn(.5);
        b.e.vx=b.e.face*560;
        b.swing=.5;
        melee(b,64,76,.5,[200,210,240]);
        b.a.cues.push('dash');
        yield .5;
        b.e.vx=0;
        yield .5;
      },
      *leap(b){
        b.face();
        yield b.warn(.4);
        yield* jump(b,-760,.85);
        waves(b,360,[170,180,230]);
        yield .6;
      }
    }
  }
};
