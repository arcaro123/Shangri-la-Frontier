import type {ActorSpec} from '../core/types';

interface BossPace {
  /** Additive reaction time and punish window, in seconds. */
  warning: number;
  recovery: number;
  /** Health is anchored by encounter, not by the boss's unscaled archetype. */
  health: number;
  damage: number;
  chain: boolean;
  rematch?: true;
  guardOpen?: number;
}

// Ordered by the campaign's biomes. Repeat archetypes keep their moves but
// inherit the tuning of their current encounter, not their first appearance.
const curve: ReadonlyArray<BossPace> = [
  {health:425, damage:1.75, warning:.24, recovery:.55, chain:false},
  {health:762, damage:2.53, warning:.16, recovery:.38, chain:false},
  {health:650, damage:2.20, warning:.12, recovery:.27, chain:false},
  {health:525, damage:1.70, warning:.11, recovery:.23, chain:false},
  {health:820, damage:2.12, warning:.10, recovery:.22, chain:false},
  {health:950, damage:2.38, warning:.07, recovery:.15, chain:true, guardOpen:.47},
  {health:970, damage:2.43, warning:.04, recovery:.08, chain:true, guardOpen:.22},
  {health:1380, damage:3.12, warning:0, recovery:0, chain:true, rematch:true},
];

export function bossPace(biome: number, ordinal=0): BossPace {
  const pace=curve[biome];
  if(!pace)throw new RangeError('Bioma desconegut: '+biome);
  // The King's airborne phases already reduce his exposure to damage;
  // the second duel adds complexity without also adding a long HP grind.
  if(biome===5&&ordinal===1)return {...pace,health:735,damage:1.94};
  return pace;
}

export function campaignBoss(base: ActorSpec, scaled: ActorSpec, pace: BossPace, biomeFactor: number): ActorSpec {
  // Retain fracture/trial/returning scaling, removing only the previous
  // biome-based HP bonus. Seals are applied by the expedition afterwards.
  const health=pace.health*(scaled.maxHp/base.maxHp)/biomeFactor;
  return {...scaled,hp:health,maxHp:health,dmg:pace.damage};
}
