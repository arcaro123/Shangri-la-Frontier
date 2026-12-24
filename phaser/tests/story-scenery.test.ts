import {storyWallPlan,terrainBays} from '../src/rendering/terrain-backdrop';
import {alcoves} from '../src/rendering/landscape';
import {readFileSync} from 'node:fs';
import {expect,it} from 'vitest';
import type Phaser from 'phaser';
import {TILE,compactLayout} from '../src/world/region';
import {generateRegion} from '../src/world/generation';
import {inSecret} from '../src/world/secret-room';
import {doorSettings} from '../src/rendering/living-scenery';
import {ceilingDetails} from '../src/rendering/ceiling-detail';
import {placeBiomeDecor} from '../src/rendering/biome-decor';
import {storyScenery} from '../src/rendering/story-scenery-art';
import {BackgroundStories,collidesWithArchitecture,placeStoryScenery,visibleStoryScenery,SCENES_CAP} from '../src/rendering/story-scenery';
import {prefs} from '../src/ui/preferences';
const rules=JSON.parse(readFileSync('public/fixture/world/rules.json','utf8'));

it('defines five visually distinct scenes in each of the eight biomes',()=>{
  const sets=Object.values(storyScenery);expect(sets.length).toBe(8);
  const names=new Set<string>(),recipes=new Set<string>();
  for(const set of sets){
    expect(set.length).toBe(5);
    for(const s of set){names.add(s.name);recipes.add(JSON.stringify(s.props));expect(s.props.length).toBeGreaterThanOrEqual(4);}
  }
  expect(names.size).toBe(40);expect(recipes.size).toBe(40);
});
it('repeats all scenes and previous dressing across both maps of each biome at multiple seeds',()=>{
  for(let id=0;id<8;id++)for(const v of [1,2] as const)for(const seed of [344,31749,31750]){
    const r=generateRegion(rules,id,seed,undefined,compactLayout(v)),before=r.grid.slice();
    const doors=doorSettings(r);
    const frame=JSON.parse(readFileSync('public/fixture/world/land-'+r.theme+'.json','utf8')).frames;
    const getFrame=(_key:string,name:string)=>{
      const f=frame[name]?.frame;return f?{width:f.w,height:f.h}:undefined;
    };
    const painted=alcoves({textures:{getFrame}} as unknown as Phaser.Scene,r).map(p=>{
      const f=getFrame('',p.frame)!;
      return {left:p.x,right:p.x+f.width,top:p.y,bottom:p.y+f.height};
    });
    const {stories:spots,footprints:fixtures}=storyWallPlan(r,terrainBays(r,doors),doors,painted);
    const props=placeBiomeDecor(r,doors,ceilingDetails(r,doors));
    const name=`${r.theme} · variant ${v} · seed ${seed}`;
    const counts=new Map<string,number>(),mirrors=new Map<string,Set<boolean>>();
    for(const p of spots){
      counts.set(p.scene.name,(counts.get(p.scene.name)??0)+1);
      const values=mirrors.get(p.scene.name)??new Set();values.add(p.flip);mirrors.set(p.scene.name,values);
      expect(r.grid[p.ty][p.tx]).toBe('#');
      expect(p.y).toBe(p.ty*TILE);
      const extent=Math.ceil(57*p.size)+5;
      expect(fixtures.every(d=>!collidesWithArchitecture(p,d))).toBe(true);
      expect(doors.every(d=>p.x+extent<=d.left-16||p.x-extent>=d.right+16||p.y-84>=d.y+9||p.y<=d.top-10)).toBe(true);
      if(r.exterior)expect(p.tx+p.span<r.exterior[0]-1||p.tx-p.span>r.exterior[1]+1).toBe(true);
      for(let dx=-p.span;dx<=p.span;dx++)for(let dy=1;dy<=p.height;dy++){
        expect(r.grid[p.ty-dy][p.tx+dx]).toBe('.');
        expect(r.secrets.some(s=>inSecret(s,p.tx+dx,p.ty-dy))).toBe(false);
      }
    }
    expect(counts.size,name).toBe(5);
    expect([...mirrors.values()].every(s=>s.size===2),name).toBe(true);
    expect([...counts.values()].every(n=>n>=2),name+' '+JSON.stringify([...counts])).toBe(true);
    expect(new Set(spots.map(p=>Math.floor(p.tx*5/r.w))).size,name).toBeGreaterThanOrEqual(3);
    const older=props.reduce<Record<string,number>>((out,p)=>(out[p.art.name]=(out[p.art.name]??0)+1,out),{});
    expect(Object.keys(older).length).toBe(10);
    expect(Object.values(older).every(p=>p>=2),name).toBe(true);
    expect(r.grid).toEqual(before);
  }
},25000);
it('draws behind the player, culls distant scenes and freezes chains in reduced motion',()=>{
  const r=generateRegion(rules,1,344,undefined,compactLayout(2)),doors=doorSettings(r);
  const spots=placeStoryScenery(r,doors);
  expect(placeStoryScenery(r,doors)).toEqual(spots);
  const s=spots.find(p=>p.scene.props.some(x=>x[0]==='chain'))!;
  const left=Math.max(0,s.x-320),top=Math.max(0,s.y-180);
  expect(visibleStoryScenery(spots,left,top)).toContain(s);
  expect(visibleStoryScenery(spots,left,top).length).toBeLessThanOrEqual(SCENES_CAP);
  expect(visibleStoryScenery(spots,99999,0)).toEqual([]);
  const depths:number[]=[],clears=[0,0],draws=[0,0];
  const make=(i:number)=>{
    const g={setDepth:(d:number)=>{depths.push(d);return g},clear:()=>{clears[i]++;return g},
      fillStyle:()=>g,lineStyle:()=>g,fillRect:()=>{draws[i]++;return g},
      fillPoints:()=>{draws[i]++;return g},strokePoints:()=>{draws[i]++;return g}};
    return g;
  };
  let n=0;const paint=new BackgroundStories({add:{graphics:()=>make(n++)}} as unknown as Phaser.Scene,r,doors);
  const prior=prefs.reduceMotion;
  try{
    prefs.reduceMotion=true;paint.draw(left,top,1);paint.draw(left,top,2);
    expect(clears).toEqual([1,1]);expect(depths.every(d=>d<-7)).toBe(true);
    expect(draws.every(d=>d>0)).toBe(true);
    prefs.reduceMotion=false;paint.draw(left,top,2);paint.draw(left,top,3);
    expect(clears).toEqual([1,3]);
  }finally{prefs.reduceMotion=prior}
});

it('reserves the footprint of an existing painted alcove',()=>{
  const r=generateRegion(rules,1,344,undefined,compactLayout(2)),doors=doorSettings(r);
  const a=placeStoryScenery(r,doors)[0],f={left:a.x-38,right:a.x+42,top:a.y-115,bottom:a.y};
  const moved=placeStoryScenery(r,doors,[f]);
  expect(moved.length).toBeGreaterThanOrEqual(10);
  expect(moved.every(p=>!collidesWithArchitecture(p,f))).toBe(true);
});
