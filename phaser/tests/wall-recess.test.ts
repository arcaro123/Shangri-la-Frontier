import {expect,it} from 'vitest';

it('keeps the original frame and transparent pixels when painting the flat amber window',async()=>{
  const {sunsetRecess}=await import('../src/rendering/wall-surface');
  const w=30,h=48,im=new Uint8ClampedArray(w*h*4);
  for(let i=0;i<w*h;i++)im.set([200,166,135,255],i*4);
  im.set([80,42,44,255],0);
  im.set([241,211,172,0],4);
  sunsetRecess(im,w,h);
  expect([...im.slice(0,8)]).toEqual([80,42,44,255,241,211,172,0]);
  const interior=(x:number,y:number)=>[...im.slice((y*w+x)*4,(y*w+x)*4+4)];
  expect(interior(15,8)).not.toEqual(interior(15,36));
  expect(interior(15,8)[0]).toBeLessThan(200);
  expect(interior(15,36)[3]).toBe(255);
});
