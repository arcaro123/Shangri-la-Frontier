import type {Expedition} from './expedition';
import {TILE,type Landmark,type Region} from './region';

export type ChestChoice={index:number;skill:string;x:number;y:number;at?:number};
export type SkillSlot=0|1;

/** Reserve three positions on the same walkable floor without changing save indices. */
export function placeWeaponPillars(r:Region){
  const pool=r.objects.filter(o=>o.kind==='chest'&&o.reward?.kind==='weapon'&&o.reward.vault_guard===undefined&&
    !o.reward.curse&&!o.reward.vortex_gallery&&!o.reward.vortex_annex);
  if(!pool.length||pool.some(o=>o.reward?.pillars))return;
  const o=pool[(r.seed+r.id*19)%pool.length];
  let best:{score:number;y:number;xs:[number,number,number]}|undefined;
  for(let row=2;row<r.h;row++){
    const y=row*TILE, above=r.grid[row-1],head=r.grid[row-2],floor=r.grid[row];
    for(let col=4;col<r.w-4;col++){
      const left=col-4,right=col+4;
      if(floor.slice(left,right+1)!=='#########'||above.slice(left,right+1)!=='.........'||
        head.slice(left,right+1)!=='.........')continue;
      const lo=left*TILE,hi=(right+1)*TILE;
      const xs:[number,number,number]=[(col-2.5)*TILE,(col+.5)*TILE,(col+3.5)*TILE];
      const band=(x:number,yy:number,pad:number,h=76)=>x>=lo-pad&&x<=hi+pad&&Math.abs(yy-y)<h;
      const score=Math.abs(o.x-xs[1])+Math.abs(o.y-y)*2;
      if(best&&score>=best.score)continue;
      if((r.mainHazard?.ys.some((yy,i)=>band(r.mainHazard!.start+r.mainHazard!.dir*i*TILE,yy,90,120)))||
        r.objects.some(m=>m!==o&&band(m.x,m.y,12))||
        r.objects.some(m=>(m.kind==='boss'||m.kind==='ambush')&&m.left!==undefined&&m.right!==undefined&&
          m.right>=lo&&m.left<=hi&&Math.abs(m.y-y)<120)||
        [r.start,r.portal].some(([x,yy])=>band(x,yy,40))||
        (r.exitKey&&band(r.exitKey.x,r.exitKey.y,20))||
        [...(r.features??[]),...(r.events??[]),...(r.sites??[])].some(m=>band(m.x,m.y,12))||
        [...(r.climbs??[]),...r.lifts].some(l=>l.x>=lo-24&&l.x<=hi+24&&y>=l.high-48&&y<=l.low+48)||
        r.secrets.some(({bounds:[x,yy,w,h]})=>x+w>=left&&x<=right&&yy<=row&&yy+h>=row-2)||
        xs.some(x=>r.decor.some(([,xx,yy,where])=>where==='floor'&&Math.abs(xx-x)<32&&Math.abs(yy-y)<48)))continue;
      best={score,y,xs};
    }
  }
  if(best)o.reward!.pillars={y:best.y,xs:best.xs};
}

export function equippedSkills(run:Expedition):[string,string]{
  const skills=run.f.classInfo.skills;
  return [skills?.[0]??'granada',skills?.[1]??'trampa'];
}

export function chestChoice(run:Expedition,index:number):ChestChoice|undefined {
  const o=run.r.objects[index],item=o?.reward;
  const wanted=item?.kind==='skill'?item.id:undefined;
  const pool=Object.keys(run.f.skills??{});
  if(!o||!item||!wanted||!pool.includes(wanted))return;
  const equipped=equippedSkills(run),start=pool.indexOf(wanted);
  const skill=pool.slice(start).concat(pool.slice(0,start)).find(id=>!equipped.includes(id))??wanted;
  const {p,tiles}=run.arena,{x,y}=o,sign=p.cx<x?1:-1;
  const drop=[40,-40,26,-26].map(n=>x+n*sign).find(xx=>
    '#='.includes(tiles.tile(Math.floor(xx/tiles.size),Math.floor((y+1)/tiles.size)))&&
    !tiles.solid(xx-8,y-15)&&!tiles.solid(xx+8,y-15)&&tiles.clear(x,y-20,xx,y-20));
  return {index,skill,x:drop??x,y,at:run.arena.ticks};
}

export const curseDelay=.90,curseLife=.23;
export function curseChest(run:Expedition,o:Landmark){
  const {arena:a,r}=run,{x,y}=o;
  // Clip the marked burst at masonry. The footprint never hits through a wall
  // or extends down through the supporting floor onto a separate passage.
  const extent=(dir:number)=>{
    let n=12;
    for(;n<=90;n+=6){
      if(a.tiles.solid(x+dir*n,y-14)||!a.tiles.clear(x,y-14,x+dir*n,y-14))break;
    }
    return n-6;
  };
  const l=extent(-1),rgt=extent(1);
  a.hazards.push({
    box:()=>({x:x-l,y:y-58,w:l+rgt,h:58}),
    delay:curseDelay,maxDelay:curseDelay,life:curseLife,
    dmg:1.55+Math.max(0,r.id)*.15,color:[224,128,255],visual:'chest-curse'
  });
  a.cues.push('trap_warning');
}
