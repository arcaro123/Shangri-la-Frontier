import type Phaser from 'phaser';
import {overlap} from '../core/types';
import type {Body} from '../physics/tiles';
import type {Enemy} from '../enemies/enemy';
import type {Arena} from './arena';
import type {Point,Region} from './region';

type Graphics=Phaser.GameObjects.Graphics;
type Trap={
  kind:'spikes'|'dart';x:number;y:number;dir:number;
  t:number;warning:number;flash:number;enemyHits?:WeakSet<Enemy>;
  phase:'ready'|'warning'|'active'|'rearming';
};

const spikeWarning=.48,spikeActive=.55,spikeRearm=1.6;

/** Generated level hazards. Call after the arena advances projectiles, so a
 * newly launched dart is still at the muzzle on its first rendered frame. */
export class Pitfalls{
  readonly traps:Trap[]=[];
  // Tiles.move's embedded-body recovery point is updated even in flight.
  // Pits instead remember the last supported, spike-free place to stand.
  private checkpoint?:Point;
  private readonly pitEnemyHits=new WeakMap<Enemy,number>();

  constructor(private readonly region:Region){
    for(const {kind,id,x,y,dir} of region.objects){
      if(kind!=='trap'||(id!=='spikes'&&id!=='dart'))continue;
      this.traps.push({kind:id,x,y,dir:dir===-1?-1:1,t:0,warning:0,flash:0,phase:'ready'});
    }
  }

  private terrain(a:Arena){
    const {p,tiles}=a,t=tiles.size,feet=p.y+p.h;
    // Native covered_tiles excludes a cell touched only along an edge.
    for(let ty=Math.floor(p.cy/t);ty<Math.ceil((feet-1)/t);ty++){
      for(let tx=Math.floor((p.x+4)/t);tx<Math.ceil((p.x+p.w-4)/t);tx++){
        if(tiles.tile(tx,ty)!=='S')continue;
        p.damage(2,p.cx);
        const [cx,base]=this.region.start;
        const [x,y]=this.checkpoint??[cx-p.w/2,base-p.h];
        p.x=p.prevX=x;p.y=p.prevY=y;p.vx=p.vy=0;
        (p as Body).safePosition=[x,y];
        p.invuln=Math.max(p.invuln,1);
        return;
      }
    }
    if(!p.ground)return;
    const tx=Math.floor(p.cx/t),ty=Math.floor((feet-1)/t);
    for(let i=tx-2;i<=tx+2;i++){
      if(tiles.tile(i,ty)==='S'||tiles.tile(i,ty+1)==='S')return;
    }
    const supported=(x:number)=>{
      const tile=tiles.tile(Math.floor(x/t),Math.floor((feet+2)/t));
      return tile==='#'||tile==='=';
    };
    if(supported(p.x+2)&&supported(p.x+p.w-2))this.checkpoint=[p.x,p.y];
  }

  private dart(tr:Trap,a:Arena,dt:number){
    const {p,tiles}=a,x=tr.x+tr.dir*13,y=tr.y-28;
    tr.flash=Math.max(0,tr.flash-dt);
    // The player starts the warning. Fire even if they leave the lane,
    // unless a wall closes across the original line of fire.
    const aligned=Math.abs(p.cx-x)<440&&Math.abs(p.cy-y)<65&&(p.cx-x)*tr.dir>0;
    const target=aligned&&tiles.clear(x,y,p.cx,y);
    if(tr.warning>0){
      tr.warning=Math.max(0,tr.warning-dt);
      if(tr.warning>0)return;
      tr.t=0;
      if(aligned&&!target)return;
      tr.flash=.25;
      a.cues.push('shoot');
      const s=a.shot(x,y,tr.dir*350,0,1.4,160,true,18,8,2,'arrow');
      if(s){s.color=[215,215,235];s.scenery=true}
    }else if(tr.t>2.8&&target){
      tr.warning=.7;
      a.cues.push('trap_warning');
    }
  }

  step(a:Arena,dt:number){
    const {p}=a,before=p.hp;
    if(before<=0)return;
    this.terrain(a);
    for(const e of a.enemies){
      if(e.dead||e.spec.boss||e.encounterBounds||Math.abs(e.cx-p.cx)>740||Math.abs(e.cy-p.cy)>520||
         a.ticks<(this.pitEnemyHits.get(e)??0))continue;
      const feet=e.y+e.h,ty=Math.floor((feet-2)/a.tiles.size),tx=Math.floor(e.cx/a.tiles.size);
      if(a.tiles.tile(tx,ty)!=='S')continue;
      this.pitEnemyHits.set(e,a.ticks+42);e.vy=Math.min(e.vy,-155);
      this.hitAt(a,{x:e.x,y:e.y,w:e.w,h:e.h},2,e.cx,e.cy,t=>t===e);
    }
    for(const tr of this.traps){
      const {x,y}=tr;
      const far=Math.abs(x-p.cx)>=700||Math.abs(y-p.cy)>=500;
      if(far&&(tr.kind==='dart'?tr.warning<=0:tr.phase==='ready'))continue;
      tr.t+=dt;
      if(tr.kind==='dart'){this.dart(tr,a,dt);continue}
      // A plate is inert until the player steps close. Once armed, it
      // finishes the cycle even if the player backs off and a foe walks in.
      if(tr.phase==='ready'){
        const feet=p.y+p.h;
        if(Math.abs(x-p.cx)<=66&&feet>=y-54&&feet<=y+6&&a.tiles.clear(x,y-11,p.cx,p.cy)){
          tr.phase='warning';tr.t=0;
          a.cues.push('trap_warning');
        }
        continue;
      }
      if(tr.phase==='warning'){
        if(tr.t<spikeWarning)continue;
        tr.phase='active';tr.t=0;tr.enemyHits=undefined;
      }else if(tr.phase==='rearming'){
        if(tr.t>=spikeRearm){tr.phase='ready';tr.t=0}
        continue;
      }else if(tr.t>=spikeActive){
        tr.phase='rearming';tr.t=0;tr.enemyHits=undefined;
        continue;
      }
      const box={x:x-14,y:y-22,w:28,h:24};
      if(overlap(box,p.hurtbox()))p.damage(1.5,x);
      const seen=tr.enemyHits??=new WeakSet();
      this.hitAt(a,box,1.5,x,y-11,e=>{
        if(seen.has(e))return false;
        seen.add(e);return true;
      });
    }
    if(p.hp<before){
      a.cues.push('hurt');
      if(p.hp<=0)a.cues.push('die');
      a.label(p.cx,p.y-6,'-'+Math.trunc(before-p.hp+1e-8),'#ff5a5a');
    }
  }

  private hitAt(a:Arena,box:{x:number;y:number;w:number;h:number},damage:number,x:number,y:number,gate:(e:Enemy)=>boolean){
    a.sceneryHit(box,damage*a.f.unit,x,y,gate);
  }

  draw(g:Graphics,left:number,top:number,_time:number){
    for(const tr of this.traps){
      const {x,y}=tr;
      if(x<=left-80||x>=left+720||y<=top-200||y>=top+480)continue;
      if(tr.kind==='dart')arrowEmbrasure(g,tr);
      else plate(g,tr);
    }
  }
}

function glow(g:Graphics,x:number,y:number,color:number,r:number,strength:number){
  for(let i=4;i>=1;i--)g.fillStyle(color,strength*(5-i)*.035).fillCircle(x,y,r*i/4);
}

/** Riveted firing slit set into the original wall face. The muzzle and
 * fletching are painted on the same axis the projectile travels along. */
function arrowEmbrasure(g:Graphics,tr:Trap){
  const x=tr.x,y=tr.y-28,d=tr.dir,lit=tr.warning>0||tr.flash>0;
  const rect=(color:number,a:number,b:number,w:number,h:number,alpha=1)=>
    g.fillStyle(color,alpha).fillRect(d>0?x+a:x-a-w,y+b,w,h);
  const led=tr.flash>0?0xffe6af:tr.warning>0?0xffbf6a:0xb2794d;
  // Design firmly meets the terrain at its left or right edge, never
  // a centered tile that appears to float over the surrounding masonry.
  rect(0x1e1b22,-5,-19,18,37);
  rect(0x514b47,-4,-17,15,34);
  rect(0x82705f,-4,-17,13,2);
  rect(0x302a2c,-3,14,16,3);
  rect(0x1a161a,1,-9,12,18);
  rect(0x9b7756,2,-9,11,2);rect(0x654b3e,2,7,11,2);
  for(const yy of [-13,12]){
    rect(0x382a2a,2,yy-1,4,4);
    rect(0xa2866d,3,yy,2,2);
  }
  rect(0x211c20,8,-2,7,4);
  rect(tr.flash>0?0xffe8c2:0xbfb1a5,2,-1,tr.warning>0?11:8,2);
  if(d>0)g.fillStyle(led).fillTriangle(x+14,y,x+10,y-3,x+10,y+3);
  else g.fillStyle(led).fillTriangle(x-14,y,x-10,y-3,x-10,y+3);
  rect(led,7,-13,3,2);
  if(tr.warning>0){
    // A short, local flash on the direction of fire. No global trajectory
    // drawn through intervening terrain, and no implication of a second slit.
    rect(led,15,0,9,1,.62);
    rect(led,27,0,5,1,.38);
  }
  if(lit)glow(g,x+d*10,y,led,27,tr.flash>0?.95:.53+.19*Math.sin(tr.warning*20));
}

function plate(g:Graphics,tr:Trap){
  const {x,y,t}=tr,st=tr.phase==='warning'?1:tr.phase==='active'?2:0;
  // Sunk into the walking surface with a visible recessed mechanism.
  g.fillStyle(0x1e2228).fillRect(x-18,y-5,36,6)
    .fillStyle(0x6a6e69).fillRect(x-16,y-6,32,2)
    .fillStyle(0x333a3d).fillRect(x-14,y-4,28,4)
    .fillStyle(st===1?0xffbe5a:st===2?0xe48e61:0x938271)
    .fillRect(x-17,y-5,2,2).fillRect(x+15,y-5,2,2);
  for(let i=0;i<4;i++){
    const cx=x-9+6*i;
    if(!st)g.lineStyle(2,0x9e9492).lineBetween(cx,y-7,cx,y-3);
    else if(st===1)g.fillStyle(0xc6b6ae).fillTriangle(cx,y-16,cx-3,y-6,cx+3,y-6);
    else{
      const tip=y-[20,24,22,18][i];
      g.fillStyle(0xdcd4cd).fillTriangle(cx-1,tip,cx-5,y-6,cx+3,y-6)
        .lineStyle(1,0xfff0e8).lineBetween(cx-1,tip+3,cx-1,y-8);
    }
  }
  if(st===1&&Math.floor(t*14)%2)glow(g,x,y-10,0xffbe5a,26,.6);
  if(st===2)g.lineStyle(1,0x5c5458).lineBetween(x-14,y-7,x+14,y-7);
}
