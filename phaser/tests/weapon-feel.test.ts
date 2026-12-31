import {readFileSync} from 'node:fs';
import {describe,expect,it} from 'vitest';
import {createAttack} from '../src/combat/attack';
import {attackFootwork,attackPhase,recoveryMove,weaponGesture,weaponMotion} from '../src/combat/weapon-motion';
import {attackSilhouette,drawWeaponFx,portraitGrip} from '../src/rendering/weapon-fx';
import type {Fixture} from '../src/core/types';

const {weapons}=JSON.parse(readFileSync('phaser-audit/fixture.json','utf8')) as Fixture;
const active=(id:string,combo=0,face=1)=>{
  const w=weapons[id],a=createAttack(w,combo,face);
  a.t=w.startup+w.active*.4;
  return a;
};
const v=(id:string)=>attackFootwork(active(id),0,0,1/60);
describe('Interactive attack style profiles',()=>{
  it('covers sprint cuts, planted impacts, long thrusts, whip, shield, shots, and elements',()=>{
    expect(new Set(Object.values(weapons).map(weaponGesture)).size).toBe(11);
    expect(v('llanca')).toBeGreaterThan(v('maca')*1.6);
    expect(v('daga')).toBeGreaterThan(v('escut')*2);
    expect(v('fuet')).toBeGreaterThan(0);
    expect(v('ballesta')).toBeLessThan(v('arc'));
    expect(v('tom_llamps')).toBe(0);
  });
  it('varies sword steps with combo cadence and mirrors without changing attack direction',()=>{
    const [opening,middle,final]=[0,1,2].map(n=>weaponMotion(active('espasa',n)).push);
    expect(opening).toBeGreaterThan(middle);
    expect(final).toBeGreaterThan(opening);
    expect(attackFootwork(active('espasa',0,-1),-70,-1,1/60)).toBeCloseTo(-attackFootwork(active('espasa'),70,1,1/60),8);
    expect(attackFootwork(active('llanca'),-240,-1,1/60)).toBeLessThan(attackFootwork(active('llanca'),0,0,1/60));
  });
  it('plants heavy weapons before contact, then lets movement recover',()=>{
    const a=active('guadanya'),{startup,active:window,recovery}=a.weapon;
    expect(attackPhase(a,startup*.8).phase).toBe('prepare');
    expect(weaponMotion(a,startup*.8).input).toBeLessThan(weaponMotion(active('daga'),weapons.daga.startup*.8).input);
    expect(attackPhase(a,startup).phase).toBe('strike');
    expect(attackPhase(a,startup+window+1e-8).phase).toBe('settle');
    expect(weaponMotion(a,startup+window+recovery*.9).input).toBeGreaterThan(.9);
  });
  it('keeps equipped art on the leaning body and zeroes lean in reduced-motion mode',()=>{
    const a=active('llanca');
    expect(attackSilhouette(a,true)).toEqual({angle:0,drop:0});
    expect(attackSilhouette(a,false).angle).toBeGreaterThan(0);
    expect(attackSilhouette(active('llanca',0,-1),false).angle).toBeLessThan(0);
    const grip=portraitGrip({x:20,y:10,angle:5},10,10,90);
    expect(grip.x).toBeCloseTo(10,8);
    expect(grip.y).toBeCloseTo(20,8);
    expect(grip.angle).toBe(95);
  });
  it('draws distinct graphics commands for six families and retains sparse, finite guides in reduced motion',()=>{
    const ids=['espasa','estoc','fuet','escut','ballesta','bacul_gel'];
    function shape(id:string,reduced:boolean){
      const samples: Array<[string,...number[]]>=[];
      const fake=new Proxy({}, {get:(_,key:string)=>(...vectors:number[])=>{samples.push([key,...vectors]);return fake}});
      drawWeaponFx(fake as Parameters<typeof drawWeaponFx>[0],active(id),null,{x:200,y:90},120,true,reduced);
      expect(samples.length).toBeGreaterThan(0);
      expect(samples.flatMap(s=>s.slice(1)).every(Number.isFinite)).toBe(true);
      return samples;
    }
    expect(new Set(ids.map(id=>JSON.stringify(shape(id,false)))).size).toBe(ids.length);
    for(const id of ['estoc','escut','ballesta','bacul_gel'])expect(shape(id,true).length).toBeLessThan(shape(id,false).length);
  });
});

it('eases steering back after a hit window, sooner for quick cuts than heavy blows',()=>{
  for(const id of ['daga','maca','espasa','arc']){
    const a=active(id),w=a.weapon,edge=w.startup+w.active;
    expect(recoveryMove(a)).toBe(w.move);
    a.t=edge;
    expect(recoveryMove(a)).toBe(w.move);
    const at=(ratio:number)=>{a.t=edge+w.recovery*ratio;return recoveryMove(a)};
    const locked=at(.49);a.fired=true;
    if(id==='arc')expect(locked).toBe(w.move);
    if(id==='maca')expect(locked).toBe(w.move);
    if(id==='daga')expect(locked).toBeGreaterThan(w.move);
    expect(at(.85)).toBeGreaterThan(locked);
    expect(at(1)).toBeCloseTo(1);
  }
});
