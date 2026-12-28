/** Contextual, seeded selection. Do not remove the last two moves: with
 * three moves that rule turns the whole fight into a repeating three-beat. */
export type Situation={distance:number;playerAirborne:boolean;nearWall:boolean};
type Tactic='close'|'ranged'|'gap'|'space'|'control';
const tactics:Record<string,Record<string,Tactic>>={
  CapitaBoss:{charge:'gap',slam:'control',swipe:'close'},
  GolemBoss:{slam:'control',throw:'ranged',punch:'close'},
  SpiderQueen:{web:'ranged',pounce:'gap',summon:'space'},
  BlackKnight:{combo:'close',bash:'gap',leap:'control'},
  GhostBoss:{ring:'control',dash:'gap',vanish:'space'},
  ArchMage:{barrage:'ranged',ring:'control',summon:'ranged',blink:'space'},
  DragonBoss:{combo:'close',breath:'ranged',leap:'gap',crystal_rain:'control'},
  KingBoss:{aimed:'ranged',dive:'gap',orbs:'control',spikes:'control',crown:'control'},
};

export function tacticalWeight(boss:string,move:string,{distance,playerAirborne,nearWall}:Situation){
  const reach=Math.max(0,Math.min(1,(distance-96)/260));
  const close=1-reach;
  switch(tactics[boss]?.[move]){
    case 'close': return (.45+3*close)*(playerAirborne?.48:1);
    case 'ranged': return (.65+2.4*reach)*(playerAirborne?1.32:1);
    case 'gap': return (.78+2.8*reach)*(nearWall?.68:1);
    case 'space': return (.65+1.6*close)*(nearWall?1.45:1);
    case 'control': return (1.1+1.15*(1-Math.abs(reach-.42)))*(playerAirborne?.8:1);
    default: return 1;
  }
}

export function adaptiveAttack<T extends string>(
  boss:string,options:readonly T[],history:readonly T[],situation:Situation,draw:number,
):T{
  const last=history.at(-1),previous=history.at(-2);
  const pool=options.length>1&&last===previous?options.filter(move=>move!==last):options;
  const weight=pool.map(move=>tacticalWeight(boss,move,situation)*
    (move===last?.36:move===previous?.77:1));
  let roll=draw*weight.reduce((sum,w)=>sum+w,0),i=0;
  while(i<pool.length-1&&roll>=weight[i])roll-=weight[i++];
  return pool[i];
}
