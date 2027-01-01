import {describe,expect,it} from 'vitest';
import {cartLantern,cartLightAt,lanternVisible} from '../src/rendering/cart-lantern';
import {mineAmbientBlend} from '../src/rendering/biome-ambience';
import type {BiomeHazard} from '../src/world/biome-hazards';

const moving:BiomeHazard={kind:'cart',x:16,y:192,span:48,roof:0,size:24,state:'moving',time:.6,dir:1,px:94,py:192,used:false,
  track:{start:16,end:208,ys:[192,192,192,192,192,192,192],tunnels:true}};
describe('cart emitter and material lighting',()=>{
  it('uses the moving carriage nose and points ahead on either run',()=>{
    for(const dir of [-1,1]){
      const light=cartLantern({...moving,dir})!;
      expect(light.x).toBe(moving.px+dir*24);
      expect(light.y).toBe(moving.py-31);
      expect(cartLightAt(light,light.x+dir*45,light.y)).toBeGreaterThan(.6);
      expect(cartLightAt(light,light.x-dir*45,light.y)).toBeLessThan(.02);
    }
    const ramp={...moving,track:{start:16,end:208,ys:[96,96,96,128,160,192,192],tunnels:true}};
    const light=cartLantern(ramp)!;
    expect(light.tilt).toBeGreaterThan(0);
    expect(light.y).toBeGreaterThan(moving.py-31);
  });
  it('does not light idle carts or shine out of portals at full intensity',()=>{
    expect(cartLantern({...moving,state:'warning'})).toBeUndefined();
    expect(cartLantern({...moving,px:33})).toBeUndefined();
    expect(cartLantern({...moving,px:35})!.power).toBe(0);
    expect(cartLantern({...moving,px:45})!.power).toBeGreaterThan(.25);
    expect(cartLantern({...moving,px:45})!.power).toBeLessThan(.65);
    expect(cartLantern({...moving,px:70})!.power).toBe(1);
  });
  it('occludes rock, ledges and exact diagonal corners without dimming a clear ray',()=>{
    expect(lanternVisible(['....','....'],16,16,96,16)).toBe(true);
    expect(lanternVisible(['.#..','....'],16,16,96,16)).toBe(false);
    expect(lanternVisible(['.=..','....'],16,16,96,16)).toBe(false);
    expect(lanternVisible(['.#','..'],16,16,48,48)).toBe(false);
    const l={x:16,y:16,dir:1,tilt:0,power:1};
    expect(cartLightAt(l,96,16,['.#..'])).toBe(0);
    expect(cartLightAt(l,96,16,['....'])).toBeGreaterThan(.4);
  });
  it('eases ambient warmth both ways, skipping transitions in reduced motion',()=>{
    const rising=mineAmbientBlend(0,1,.04,false);
    expect(rising).toBeGreaterThan(.15);
    expect(rising).toBeLessThan(.2);
    expect(mineAmbientBlend(rising,0,.04,false)).toBeLessThan(rising);
    expect(mineAmbientBlend(.9,1,.04,true)).toBe(0);
    expect(mineAmbientBlend(.3,1,-1,false)).toBe(.3);
  });
});
