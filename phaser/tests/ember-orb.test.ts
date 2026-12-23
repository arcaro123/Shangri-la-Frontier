import {describe,expect,it} from 'vitest';
import {orb,writeOrbFrame} from '../src/rendering/ember-orb';

function pixels(frame:number){
  const data=new Uint8ClampedArray(orb.width*orb.height*4);
  writeOrbFrame(data,frame);
  return data;
}
const alpha=(data:Uint8ClampedArray,x:number,y:number)=>data[(y*orb.width+x)*4+3];
describe('molten projectile art',()=>{
  it('keeps the center solid and margins transparent even as the flames change shape',()=>{
    for(let i=0;i<orb.frames;i++){
      const data=pixels(i);
      for(const [x,y] of [[orb.cx,orb.cy],[orb.cx+22,orb.cy],[orb.cx,orb.cy+22],[orb.cx-17,orb.cy-17]])
        expect(alpha(data,x,y)).toBe(255);
      for(const [x,y] of [[0,0],[0,orb.height-1],[orb.width-1,0],[orb.cx,orb.height-1]])
        expect(alpha(data,x,y)).toBe(0);
    }
  });
  it('produces a deterministic animation loop and does not freeze its heat pattern',()=>{
    expect(pixels(0)).toEqual(pixels(orb.frames));
    expect(pixels(0)).not.toEqual(pixels(3));
  });
});
