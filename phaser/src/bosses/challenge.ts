import type {Fixture} from '../core/types';
import {combatProfile} from '../enemies/difficulty';

/** Boss practice keeps the original actor, animation and attack data. The
 * enclosing training room has no ledges and never creates progression flags. */
export function challenge(f:Fixture,id:string,phase:number,extra=false):Fixture{
  if(!f.bosses||!Object.hasOwn(f.bosses,id))return f;
  const selected=combatProfile(f,f.bosses[id]);
  const startPhase=phase===2||phase===3?phase:1;
  selected.hp=selected.maxHp*(startPhase===1?1:startPhase===2?.66:.33);
  const art=Object.fromEntries(Object.entries(f.art).filter(([key])=>key.startsWith('player_')));
  const add=(name:string)=>{
    for(const [role,count] of Object.entries(f.clips[name])){
      if(name==='dragon'||name==='king'){
        for(let i=1;i<=3;i++)art['motion/'+name+'_'+i+'_'+role]=count;
      }else{
        const key=name+'_'+role;
        art[f.art[key]?key:'motion/'+key]=count;
      }
    }
  };
  add(selected.sheet);
  if(id==='SpiderQueen')add('spider');
  if(id==='ArchMage')add('bat');
  const grid=f.grid.map((row,i)=>(i*f.tile>=f.floor?'#':'.').repeat(row.length));
  return {...f,art,grid,actors:[selected],guardianId:id,startPhase,fracture:extra?5:f.fracture??0};
}
