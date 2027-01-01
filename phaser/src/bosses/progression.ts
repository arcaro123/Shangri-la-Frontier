import type {ActorSpec} from '../core/types';

interface BossPace {
  /** Additive reaction time and punish window, in seconds. */
  warning: number;
  recovery: number;
  /** Health is anchored by encounter, not by the boss's unscaled archetype. */
  health: number;
  damage: number;
  chain: boolean;
  /** Keep original attacks in historical chambers with stepped floors. */
  distinct?: false;
  rematch?: true;
  firstOgre?: true;
  minesDragon?: true;
  guardOpen?: number;
  demolition?: true;
}

// Ordered by the campaign's biomes. Repeat archetypes keep their moves but
// inherit the tuning of their current encounter, not their first appearance.
const curve: ReadonlyArray<BossPace> = [
  {health:425, damage:1.75, warning:.24, recovery:.55, chain:false, firstOgre:true},
  {health:762, damage:2.53, warning:.16, recovery:.38, chain:false, minesDragon:true},
  {health:650, damage:2.20, warning:.12, recovery:.27, chain:false},
  {health:525, damage:1.70, warning:.11, recovery:.23, chain:false},
  {health:820, damage:2.12, warning:.10, recovery:.22, chain:false},
  {health:950, damage:2.38, warning:.07, recovery:.15, chain:true, guardOpen:.90},
  {health:970, damage:2.43, warning:.04, recovery:.08, chain:true, guardOpen:.75},
  {health:1380, damage:3.12, warning:0, recovery:0, chain:true, rematch:true},
];

export function bossPace(biome: number, ordinal=0): BossPace {
  const pace=curve[biome];
  if(!pace)throw new RangeError('Bioma desconegut: '+biome);
  // The adaptive Knight closes gaps more often. Longer openings (above)
  // and a little less damage leave time to punish him, particularly on the
  // older routes before the King's second duel. Preserve the threat curve.
  if(biome===5&&ordinal===1)return {...pace,health:735,damage:1.82};
  if(biome===5)return {...pace,damage:pace.damage*.86,demolition:true};
  if(biome===6)return {...pace,damage:pace.damage*.86};
  return pace;
}

export function campaignBoss(base: ActorSpec, scaled: ActorSpec, pace: BossPace, biomeFactor: number): ActorSpec {
  // Retain fracture/trial/returning scaling, removing only the previous
  // biome-based HP bonus. Seals are applied by the expedition afterwards.
  const health=pace.health*(scaled.maxHp/base.maxHp)/biomeFactor;
  return {...scaled,hp:health,maxHp:health,dmg:pace.damage};
}

/** Lab duels use the campaign patterns without replacing the selected HP,
 * difficulty, or damage. The native comparison room does not call this. */
export function practiceGuardianPace(id:string){
  const level:Record<string,number>={CapitaBoss:0,DragonBoss:1,SpiderQueen:2,GhostBoss:3,GolemBoss:4,BlackKnight:5,ArchMage:6,KingBoss:5};
  return bossPace(level[id]??0);
}
