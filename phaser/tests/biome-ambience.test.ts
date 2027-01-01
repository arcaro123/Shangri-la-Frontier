import {readFileSync} from 'node:fs';
import {expect,it} from 'vitest';
import type Phaser from 'phaser';
import {ambienceSpaces,BiomeAmbience} from '../src/rendering/biome-ambience';
import {terrainBays} from '../src/rendering/terrain-backdrop';
import {generateRegion} from '../src/world/generation';
import {compactLayout,TILE} from '../src/world/region';
import {prefs} from '../src/ui/preferences';

const rules=JSON.parse(readFileSync('public/fixture/world/rules.json','utf8'));
it('anchors ambient layers inside the existing room skin and leaves every route intact',()=>{
  let count=0;
  for(let id=0;id<8;id++)for(const variant of [1,2] as const){
    const r=generateRegion(rules,id,344,undefined,compactLayout(variant)),before=r.grid.slice();
    const sites=ambienceSpaces(r,terrainBays(r));
    expect(sites.length).toBeGreaterThan(5);
    for(const s of sites){
      expect(s.left<s.x&&s.x<s.right&&s.top<s.floor).toBe(true);
      const tx=Math.floor(s.x/TILE),ty=Math.floor((s.floor+2)/TILE);
      expect(r.grid[ty][tx]).toBe('#');
      expect(r.grid[ty-1][tx]).not.toBe('#');
    }
    expect(r.grid).toEqual(before);
    count+=sites.length;
  }
  expect(count).toBeGreaterThan(100);
});
it('renders behind the playable world and freezes motion when reduced motion is enabled',()=>{
  let depth=0,commands:unknown[]=[];
  const g=new Proxy({},{
    get(_target,key){
      return (...args:unknown[])=>{
        if(key==='setDepth')depth=Number(args[0]);
        else if(key==='clear')commands=[];
        else commands.push([key,args]);
        return g;
      };
    }
  });
  const image={
    setDepth:()=>image,setPosition:()=>image,setDisplaySize:()=>image,
    setAlpha:()=>image,setVisible:()=>image,
  };
  const ctx={createImageData:(w:number,h:number)=>({data:new Uint8ClampedArray(w*h*4)}),putImageData:()=>{}};
  const scene={add:{graphics:()=>g,image:()=>image},textures:{exists:()=>false,createCanvas:()=>({getContext:()=>ctx,refresh:()=>{}})}} as unknown as Phaser.Scene;
  const r={theme:'mines',secrets:[]};
  const painter=new BiomeAmbience(scene,r,[{left:1,right:8,base:8,top:2,seed:233}]);
  const prior=prefs.reduceMotion;
  try{
    prefs.reduceMotion=false;painter.draw(0,0,1);const motion=JSON.stringify(commands);
    painter.draw(0,0,2);expect(JSON.stringify(commands)).not.toBe(motion);
    prefs.reduceMotion=true;painter.draw(0,0,1);const staticView=JSON.stringify(commands);
    painter.draw(0,0,2);expect(JSON.stringify(commands)).toBe(staticView);
    expect(depth).toBeLessThan(-7);
    painter.draw(10000,0,0);expect(commands).toHaveLength(0);
  }finally{prefs.reduceMotion=prior}
});
