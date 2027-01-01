import {guardianArticulation} from '../src/animations/guardian-articulation';
import {expect,it} from 'vitest';
import {guardianBetweenMesh,guardianAirPose,guardianRegistration} from '../src/animations/guardian-inbetweens';
import {bossKeyDrawing,type BossFrameInput} from '../src/animations/boss-frames';
import {guardianPose} from '../src/animations/guardian';
import {paintBossPixels} from '../src/rendering/boss-pixels';
import type {XY} from '../src/animations/boss-rig';

const bitmap=(shift=0)=>{
  const data=new Uint8ClampedArray(128*128*4);
  for(let y=53;y<77;y++)for(let x=45;x<69;x++){
    const i=(128*y+x+shift)*4;
    data[i]=(x*13+y*7)%211;data[i+1]=(x*23-y*7)%256;data[i+2]=73;data[i+3]=255;
  }
  return data;
};

it('creates a third real drawing between atlas cels without blending source colors',()=>{
  const a=bitmap(),b=bitmap(6),registration=guardianRegistration(a,b);
  const mid=new Uint8ClampedArray(a.length);
  paintBossPixels(a,128,128,mid,128,0,guardianBetweenMesh(registration,'knight'));
  const span=(image:Uint8ClampedArray)=>{
    let sx=0,n=0;for(let i=3;i<image.length;i+=4)if(image[i]){sx+=Math.floor(i/4)%128;n++;}
    return sx/n;
  };
  expect(span(mid)).toBeGreaterThan(span(a)+.9);
  expect(span(mid)).toBeLessThan(span(b)-.9);
  expect(mid).not.toEqual(a);expect(mid).not.toEqual(b);
  const originalColors=new Set(Array.from({length:a.length/4},(_,i)=>a.slice(i*4,i*4+4).join(',')));
  for(let i=0;i<mid.length;i+=4)expect(originalColors.has(mid.slice(i,i+4).join(','))).toBe(true);
});

it('slots one between drawing in walks, attacks, and deaths without anticipating the active hit',()=>{
  const clips={walk:13,idle:9,attack:13,death:9,hurt:13}, walk={time:1/12+.065,vx:80,expressive:true};
  expect(guardianPose('knight',clips,walk)).toMatchObject({role:'walk',index:1,between:2});
  expect(guardianPose('knight',clips,{...walk,expressive:false}).between).toBeUndefined();
  expect(guardianPose('knight',clips,{time:3,tele:.01,tell:.65,expressive:true}).between).toBeUndefined();
  expect(guardianPose('knight',clips,{time:3,actionAge:0,swing:.2,expressive:true})).toMatchObject({role:'attack',index:6});
  expect(guardianPose('knight',clips,{time:3,actionAge:.047,swing:.2,expressive:true})).toMatchObject({role:'attack',index:6,between:7});
  expect(guardianPose('knight',clips,{time:3,dead:true,age:1.75/14,expressive:true})).toMatchObject({role:'death',index:1,between:2});
  expect(guardianPose('knight',clips,{time:3,dead:true,age:1.75/14})).not.toHaveProperty('between');
});

it('keeps mesh triangles oriented at every scored jump phase, including extremes in registration',()=>{
  const air=[
    guardianAirPose(true,false,0,.2,.6,'leap',Infinity)!,
    guardianAirPose(false,false,-610,0,.6,'leap',Infinity)!,
    guardianAirPose(false,false,0,0,.6,'leap',Infinity)!,
    guardianAirPose(false,false,490,0,.6,'leap',Infinity)!,
    guardianAirPose(true,false,0,0,.6,'leap',.04)!,
    guardianAirPose(false,true,400,0,.6,'dash',Infinity)!
  ];
  expect(air.map(v=>v.stage)).toEqual(['coil','rise','apex','fall','land','glide']);
  expect(guardianAirPose(false,true,25,0,.6,'ring',Infinity)).toBeUndefined();
  for(const a of air){
    const registered=Array.from({length:81},(_,i):XY=>[i%3?-4:4,i%2?-4:4]);
    const mesh=guardianBetweenMesh(registered,'knight',a);
    for(const [ia,ib,ic] of mesh.grid.faces){
      const [[a,b],[c,d],[e,f]]=[mesh.posed[ia],mesh.posed[ib],mesh.posed[ic]];
      expect((c-a)*(f-b)-(d-b)*(e-a)).toBeGreaterThan(0);
    }
  }
  expect(guardianBetweenMesh(undefined,'knight',air[1]).posed).not.toEqual(guardianBetweenMesh(undefined,'knight',air[3]).posed);
});

it('adds distinct Dragon and King anatomy cels at a half-key without moving the release pose',()=>{
  const s:BossFrameInput={kind:'dragon',time:4.08,age:.33,vx:100,vy:0,ground:true,
    dead:false,action:null,tele:0,tell:0,swing:0,recoverUntil:0,phaseChange:0,script:false,flash:0};
  for(const kind of ['dragon','king'] as const){
    const pose={...s,kind};
    expect(bossKeyDrawing(pose,64,16)).toEqual(bossKeyDrawing(pose,32,8));
    expect(bossKeyDrawing(pose,65,16).pose).not.toEqual(bossKeyDrawing(pose,64,16).pose);
    expect(bossKeyDrawing({...pose,dead:true},65,16).pose).not.toEqual(bossKeyDrawing({...pose,dead:true},32,8).pose);
    const action=kind==='dragon'?'breath':'aimed',motion={kind:kind==='dragon'?'breath':'cast',start:4.071,duration:.26,accent:0} as const;
    expect(bossKeyDrawing({...pose,action,motion},65,16)).toEqual(bossKeyDrawing({...pose,action,motion},32,8));
  }
});


it('fixes the supporting pixels during the entire brace while the hand has its own travel',()=>{
  const profiles=[['ogre','swipe'],['golem','slam'],['spider','threads'],['ghost','ring'],
    ['knight','demolition'],['mage','barrage']] as const;
  const planted=113;
  for(const [family,action] of profiles){
    const gesture=guardianArticulation(family,action,.10,.7,0)!;
    const mesh=guardianBetweenMesh(undefined,family,undefined,gesture,planted);
    const ready=guardianBetweenMesh(undefined,family,undefined,undefined,planted);
    expect(mesh.posed).not.toEqual(ready.posed);
    for(const [i,p] of mesh.grid.points.entries())if(p[1]>=planted)expect(mesh.posed[i]).toEqual(p);
    for(const [i,j,k] of mesh.grid.faces){
      const [[a,b],[c,d],[e,f]]=[mesh.posed[i],mesh.posed[j],mesh.posed[k]];
      expect((c-a)*(f-b)-(d-b)*(e-a)).toBeGreaterThan(0);
    }
    const hit=guardianArticulation(family,action,0,.7,.085)!;
    expect(guardianBetweenMesh(undefined,family,undefined,hit,planted).posed).not.toEqual(mesh.posed);
  }
});
