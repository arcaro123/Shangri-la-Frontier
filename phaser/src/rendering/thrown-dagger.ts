import type Phaser from 'phaser';
import type {Shot} from '../combat/projectiles';

type Point=readonly [number,number];
// Short broad blade, separate crossguard and grip. Coordinates are relative
// to the projectile; the direction is visual only, never touches collisions.
export function daggerVertices(s:Pick<Shot,'x'|'y'|'vx'|'vy'|'life'>,reduced=false){
  const flight=Math.atan2(s.vy,s.vx);
  const a=flight+(reduced?0:Math.sin(s.life*35)*.19);
  const cos=Math.cos(a),sin=Math.sin(a);
  const at=(x:number,y:number):Point=>[Math.round(s.x+x*cos-y*sin),Math.round(s.y+x*sin+y*cos)];
  return {
    tip:at(12,0),shoulderA:at(5,-3),shoulderB:at(4,4),
    heelA:at(-4,-2),heelB:at(-4,3),guardA:at(-4,-5),guardB:at(-4,5),
    handle:at(-8,0),pommel:at(-10,0),tail:at(-17,0)
  };
}
export function drawThrownDagger(g:Phaser.GameObjects.Graphics,s:Shot,t:number,reduced:boolean){
  const k=daggerVertices(s,reduced),p=k.tip,a=k.shoulderA,b=k.shoulderB,c=k.heelA,d=k.heelB;
  if(!reduced&&Math.hypot(s.x-s.originX,s.y-s.originY)>20)
    g.lineStyle(2,0xa6bac4,.22).lineBetween(...k.tail,...k.handle);
  g.lineStyle(4,0x222128).lineBetween(...k.pommel,...k.handle);
  g.lineStyle(2,0xa67a56).lineBetween(...k.pommel,...k.handle);
  g.lineStyle(3,0x292a34).lineBetween(...k.guardA,...k.guardB);
  g.lineStyle(1,0xe6bc80).lineBetween(...k.guardA,...k.guardB);
  g.fillStyle(0x788c9e).fillTriangle(...p,...a,...c).fillTriangle(...p,...c,...d)
    .fillStyle(0xc8d4d7).fillTriangle(...p,...d,...b);
  g.lineStyle(1,0xffefd7,.78+(reduced?0:.18*Math.sin(t*20))).lineBetween(...p,...a).lineBetween(...a,...c);
}
