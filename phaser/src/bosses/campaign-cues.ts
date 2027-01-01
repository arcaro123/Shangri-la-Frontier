import {clamp} from '../core/types';
import type {Director} from './director';
import {minesDragonStatus} from './mines-dragon';

type Status={status:string;progress:number|null;color:number};
const names:Record<string,Record<string,string>>={
  GolemBoss:{slam:'Esquerda de granit',throw:'Llançament de blocs',punch:'Puny de pedra'},
  SpiderQueen:{threads:'Teler de la reina',web:'Nius de seda',pounce:'Salt de la reina',summon:'Crida al niu'},
  GhostBoss:{ring:'Eco en tres temps',dash:'Embestida espectral',vanish:'Tall de l’aparició'},
  BlackKnight:{combo:'Triple tall',bash:'Embestida amb escut',leap:'Tall ascendent'},
  ArchMage:{barrage:'Agulles del bastó',ring:'Runes alternes',summon:'Invocació',blink:'Translació'},
  DragonBoss:{combo:'Urpes del drac',leap:'Aterratge de brases',crystal_rain:'Despreniment de cristall',breath:'Alè del drac'},
  KingBoss:{aimed:'Segell de la corona',dive:'Picat del rei',orbs:'Guàrdia en formació',spikes:'Llances reials',crown:'Sentència de la corona'}
};
const originalNames:Record<string,Record<string,string>>={
  GolemBoss:{slam:'Cop sísmic',throw:'Pluja de rocs',punch:'Puny de pedra'},
  SpiderQueen:{web:'Ventall de seda',pounce:'Salt de la reina',summon:'Crida al niu'},
  GhostBoss:{ring:'Anells espectrals',dash:'Embestida espectral',vanish:'Ràfega espectral'},
  BlackKnight:{combo:'Triple tall',bash:'Embestida amb escut',leap:'Salt del cavaller'},
  ArchMage:{barrage:'Ventall arcà',ring:'Doble anell',summon:'Invocació',blink:'Translació'},
  DragonBoss:{combo:'Urpes del drac',leap:'Caiguda del drac',crystal_rain:'Pluja de cristall',breath:'Alè del drac'},
  KingBoss:{aimed:'Ràfega reial',dive:'Picat del rei',orbs:'Anells de la corona',spikes:'Llances reials',crown:'Corona fragmentada'}
};

const pale=0xaacfb7;
const ratio=(value:number,total:number)=>clamp(value/Math.max(.001,total),0,1);

/** Labels are derived from the attack clock, not the sprite's current cell.
 * A previous action or an interrupted warning never becomes a stale cue. */
export function campaignGuardianCue(b:Director):Status|undefined{
  if(!b.pace||b.e.dead||b.e.hp<=0)return;
  if(b.phaseChange>0)return {status:'Canvi de fase',progress:ratio(b.phaseChange,.95),color:0xd9c3aa};
  const s=b.special;
  if(s.phase===b.phase()){
    if(s.warning>0)return {status:s.label,progress:ratio(s.warning,s.pulse||s.tell),color:s.color};
    if(s.chain>0)return {status:'Segona pulsació',progress:ratio(s.cool,.65),color:s.color};
  }
  const dragon=minesDragonStatus(b);
  if(dragon)return dragon;
  const opening=b.opening;
  if(b.script&&opening&&opening.until>b.time)return {
    status:opening.label,progress:ratio(opening.until-b.time,opening.duration),color:pale
  };
  const labels=(b.distinct?names:originalNames)[b.kind];
  if(b.script&&b.action&&b.tele>0&&Object.hasOwn(labels??{},b.action)){
    const label=labels[b.action];
    const side=b.kind==='SpiderQueen'&&b.action==='pounce'
      ? b.e.face<0?' a l’esquerra':' a la dreta':'';
    return {status:label+side,progress:ratio(b.tele,b.tell),color:s.color};
  }
  if(b.kind==='BlackKnight'&&!b.script&&!s.busy&&b.recoverUntil>b.time&&b.pace.guardOpen)
    return {status:'Guàrdia oberta',progress:ratio(b.recoverUntil-b.time,b.pace.guardOpen),color:pale};
}
