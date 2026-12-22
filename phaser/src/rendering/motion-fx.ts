import type Phaser from 'phaser';
import type {Player} from '../player/player';
import {terrainPalette} from './terrain-tone';

type Graphics=Phaser.GameObjects.Graphics;
type Particle={x:number;y:number;vx:number;vy:number;born:number;life:number;size:number;index:number;color:number};
type Sample={tick:number;ground:boolean;vx:number;roll:number;x:number;y:number};
const seed=(i:number,t:number)=>((Math.imul(i+3,1664525)^Math.imul(t+7,1013904223))>>>0)%1000/1000;
const budget=48;

export class MotionFX{
  private prior?:Sample;
  private particles:Particle[]=[];
  private dust(x:number,y:number,tick:number,count:number,tint:number,boost:number,side=0){
    for(let i=0;i<count;i++){
      const sign=side||((i%2)*2-1),q=seed(i,tick),u=seed(i+11,tick);
      this.particles.push({x:x+(u-.5)*12,y:y-2,vx:sign*(.35+q*2)*boost,vy:(.18+u)*boost*.66,
        born:tick,life:9+Math.floor(q*9),size:1+Math.floor(u*3),index:i,color:tint});
    }
    if(this.particles.length>budget)this.particles.splice(0,this.particles.length-budget);
  }
  draw(g:Graphics,p:Player,x:number,y:number,tick:number,theme:string,reduced:boolean){
    const before=this.prior;
    this.prior={tick,ground:p.ground,roll:p.roll,vx:p.vx,x,y};
    if(reduced||p.hp<=0){this.particles.length=0;return;}
    if(before&&!before.ground&&p.ground&&Math.abs(before.y-y)<80&&p.visual.land>0){
      const hard=p.visual.landDuration>.14;
      this.dust(x,y,tick,hard?10:4,terrainPalette(theme).accent,hard?1.45:.9);
    }else if(before&&before.roll<=0&&p.roll>0&&p.ground){
      this.dust(x-p.face*8,y,tick,7,terrainPalette(theme).rim,1.35,-p.face);
    }else if(before&&p.ground&&p.visual.transition>0&&before.vx*p.vx<0&&Math.abs(before.vx)>90){
      this.dust(x,y,tick,4,terrainPalette(theme).rim,1,Math.sign(before.vx));
    }
    this.particles=this.particles.filter(v=>tick-v.born<v.life);
    for(const v of this.particles){
      const age=tick-v.born,q=age/v.life,pixel=Math.max(1,v.size-Math.floor(q*1.6));
      const px=Math.round(v.x+v.vx*age*(1-.36*q)),py=Math.round(v.y-v.vy*age*(1-.62*q));
      g.fillStyle(v.color,(1-q)*.62).fillRect(px,py,pixel,v.index%3===0?pixel+1:pixel);
    }
    if(p.roll>0&&before&&Math.abs(before.x-x)<50){
      const tint=terrainPalette(theme).accent;
      for(let i=0;i<3;i++){
        const q=seed(i,Math.floor(tick/3)), px=Math.round(x-p.face*(15+q*20)),py=Math.round(y-8-i*3);
        g.fillStyle(tint,.24+i*.09).fillRect(px,py,4+Math.floor(q*7),1);
      }
    }
  }
}
