import type {Director} from './director';

export const DRAGON_BREATH_RECOVERY=.72;

export function minesDragonStatus(b:Director){
  if(b.kind!=='DragonBoss'||!b.pace?.minesDragon||b.e.dead||
    b.phaseChange>0||b.phase()!==b.visualPhase||!b.script||b.action!=='breath')return;
  if(b.breathRecoverUntil>b.time)return {
    status:'El drac agafa aire',progress:(b.breathRecoverUntil-b.time)/DRAGON_BREATH_RECOVERY,color:0xaacfb7
  };
  if(b.tele>0){
    const frost=b.visualPhase===3,direction=b.e.face<0?'a l’esquerra':'a la dreta';
    return {status:(frost?'Alè glaçat ':'Alè de foc ')+direction,
      progress:b.tele/Math.max(b.tele,b.tell),color:frost?0xa4e4ff:0xf5c38e};
  }
}
