import {expect,it} from 'vitest';
import {cartLampFloor,cartLamps,trackHeight,type BiomeHazard} from '../src/world/biome-hazards';
import {cartRailProfile} from '../src/world/cart-track';
import {hazardScenery} from '../src/rendering/scenery-spacing';

it('reserves the exact low tunnel, elevated signals and the profile under the cart on a stepped track',()=>{
  for(const reverse of [false,true]){
    const [start,end]=reverse?[384,0]:[0,384];
    const ys=Array.from({length:13},(_,i)=>i<4?192:i<9?224:256);
    if(reverse)ys.reverse();
    const tr={start,end,ys,rail:cartRailProfile(start,end,ys),tunnels:true};
    const o={kind:'cart',x:start,y:ys[0],track:tr} as BiomeHazard;
    const boxes=hazardScenery(o);
    const check=(x:number,y:number)=>boxes.some(b=>x>=b.left&&x<=b.right&&y>=b.top&&y<=b.bottom);
    expect(check(end,ys.at(-1)!-59)).toBe(true);
    for(const x of cartLamps(tr))expect(check(x,cartLampFloor(tr,x)-57)).toBe(true);
    for(let x=0;x<=384;x+=4)expect(check(x,trackHeight(tr,x)-5)).toBe(true);
    expect(check(200,40)).toBe(false);
  }
});
