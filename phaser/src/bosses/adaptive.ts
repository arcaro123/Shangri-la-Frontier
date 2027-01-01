/** Seeded selection before the telegraph, never during the attack. */
export type Situation={distance:number;playerAirborne:boolean;nearWall:boolean;observed?:{
  height:number;vertical:number;runway:number;groundLane:boolean;headroom:boolean;openShot:boolean;drift:number;descending:boolean;
}};
type Tactic='close'|'ranged'|'gap'|'space'|'control';
type Profile=readonly [tactic:Tactic,range:number,form:'reach'|'lane'|'leap'|'aim'|'low-shot'|'arc'|'floor'|'air-dash'|'space'|'support'|'column'];
const attacks:Record<string,Record<string,Profile>>={
  CapitaBoss:{charge:['gap',360,'lane'],slam:['control',250,'leap'],swipe:['close',160,'reach']},
  GolemBoss:{slam:['control',290,'floor'],throw:['ranged',360,'arc'],punch:['close',150,'reach']},
  SpiderQueen:{web:['ranged',330,'aim'],pounce:['gap',310,'leap'],summon:['space',175,'support']},
  BlackKnight:{combo:['close',160,'reach'],bash:['gap',310,'lane'],leap:['control',365,'leap']},
  GhostBoss:{ring:['control',210,'aim'],dash:['gap',285,'air-dash'],vanish:['space',190,'space']},
  ArchMage:{barrage:['ranged',365,'aim'],ring:['control',190,'aim'],summon:['ranged',300,'support'],blink:['space',145,'space']},
  DragonBoss:{combo:['close',240,'reach'],breath:['ranged',380,'low-shot'],leap:['gap',375,'leap'],crystal_rain:['control',500,'column']},
  KingBoss:{aimed:['ranged',400,'aim'],dive:['gap',340,'air-dash'],orbs:['control',340,'aim'],spikes:['control',500,'column'],crown:['control',290,'aim']},
};
const newProfiles:Record<string,Record<string,Profile>>={
  SpiderQueen:{web:['control',330,'floor'],threads:['control',350,'column']},GhostBoss:{ring:['control',210,'column']},
  ArchMage:{ring:['control',190,'floor']},KingBoss:{orbs:['control',340,'floor']}
};
const cut=(v:number)=>Math.min(1,Math.max(0,v));
const beyond=(distance:number,range:number)=>cut((distance-range*.88)/(range*.38));
function contextFit([,range,form]:Profile,s:Situation){
  const o=s.observed;
  if(!o)return 1;
  // A modest read of direction, not an aim prediction. Every selected move
  // still gives its normal warning and the player can reverse or dodge it.
  const projected=Math.max(0,s.distance+o.drift*.20);
  const high=cut((o.height-24)/86)*(o.descending?.60:1);
  const blocked=o.openShot?1:.13;
  switch(form){
    case 'reach':return (1-.90*beyond(projected,range))*(1-.96*high)*(o.groundLane?1:.36);
    case 'lane':return (1-.81*high)*(o.groundLane?1:.09)*
      (.19+.81*cut((o.runway-55)/174))*(1-.53*beyond(projected,range));
    case 'leap':return (o.headroom?1:.15)*(.72+.40*high)*(1-.70*beyond(projected,range));
    case 'aim':return blocked*(Math.abs(o.vertical)>58?1.26:1)*(1-.25*beyond(projected,range));
    case 'low-shot':return blocked*(1-.86*high)*(1-.34*beyond(projected,range));
    case 'arc':return (o.headroom?1:.32)*(.88+.43*high)*(1-.35*beyond(projected,range));
    case 'floor':return (1-.92*high)*(1-.47*beyond(projected,range));
    case 'air-dash':return blocked*(o.runway<62?.72:1)*(1-.50*beyond(projected,range));
    case 'space':return .60+.64*cut(1-projected/range)+(o.openShot?0:.45);
    case 'support':return .70+.49*cut((projected-range*.37)/range)+(o.openShot?0:.26);
    case 'column':return .95+.48*high;
  }
}
export function tacticalWeight(boss:string,move:string,s:Situation,distinct=true){
  const profile=(distinct?newProfiles[boss]?.[move]:undefined)??attacks[boss]?.[move];
  if(!profile)return 1;
  const {distance,playerAirborne,nearWall}=s;
  const reach=cut((distance-96)/260),close=1-reach;
  const base=(()=>{
    switch(profile[0]){
      case 'close': return (.45+3*close)*(playerAirborne?.48:1);
      case 'ranged': return (.65+2.4*reach)*(playerAirborne?1.32:1);
      case 'gap': return (.78+2.8*reach)*(nearWall?.68:1);
      case 'space': return (.65+1.6*close)*(nearWall?1.45:1);
      case 'control': return (1.1+1.15*(1-Math.abs(reach-.42)))*(playerAirborne?.8:1);
    }
  })();
  return base*contextFit(profile,s);
}
export function adaptiveAttack<T extends string>(
  boss:string,options:readonly T[],history:readonly T[],situation:Situation,draw:number,distinct=true,
):T{
  const last=history.at(-1),previous=history.at(-2);
  const pool=options.length>1&&last===previous?options.filter(move=>move!==last):options;
  const ratings=pool.map(move=>tacticalWeight(boss,move,situation,distinct));
  const top=Math.max(...ratings);
  const weight=pool.map((move,i)=>{
    const rating=ratings[i];
    // In a clear tactical situation prefer the moves that can actually
    // connect. Keep a little variety and the existing repeat penalty.
    const relevance=situation.observed&&rating<top*.42?.18:1;
    return rating*relevance*(move===last?.36:move===previous?.77:1);
  });
  let roll=draw*weight.reduce((sum,w)=>sum+w,0),i=0;
  while(i<pool.length-1&&roll>=weight[i])roll-=weight[i++];
  return pool[i];
}
