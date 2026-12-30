import type {Gear} from '../weapons/gear';

export type Action='left'|'right'|'jump'|'dash'|'attack'|'attack2'|'down'|'skill1'|'skill2'|'heal'|'spring'|'brace';
export type Box={x:number;y:number;w:number;h:number};
export interface Weapon{ guardianGift?:boolean;id:string;name:string;kind:string;style:string;
  proj?:string;color?:number[];range?:number;chain?:number;arts?:string[];signature?:string;legend?:string;desc?:string;
  dmg:number;reach:[number,number];startup:number;active:number;recovery:number;kb:number;move:number;combo:number;speed?:number;ammo?:[number,number];tags:string[];lunge?:number;clip?:string|null; }
export type EnemySize='petit'|'mitja'|'gran';
export type Exceptional='archer'|'mage'|'knight';
export type ProfileGroup={sizes:Record<EnemySize,ActorSpec>;elites:Record<EnemySize,ActorSpec>;children?:Partial<Record<EnemySize,ActorSpec>>};
export interface ActorSpec extends Box {
  size?:EnemySize;cells?:number;split?:boolean;neutral?:true;state?:'idle'|'chase';ascension?:number;variant?:Exceptional;
  id:string;name:string;sheet:string;category?:string;elite?:boolean;hp:number;maxHp:number;dmg:number;face:number;flying:boolean;boss:boolean;speed:number;artHeight:number;cool:number;armor:boolean;vulnerability:number;tint?:number;arena?:[number,number];idle?:number;contact?:number;initialTime?:number;patrolDir?:number;ground?:boolean;stepUp?:boolean;home?:[number,number]; }
export interface CueSpec{clips:string[];group:string;gain:number;cooldown:number;gap:number;priority:number}
export interface AudioSpec{events:Record<string,CueSpec>;durations:Record<string,number>;music:Record<string,string>;musicGain:number}
export interface ClassInfo{
  id?:string;name?:string;hp?:number;weapons?:[string,string];skills?:[string,string];color?:number[];
  atk_speed:number;speed:number;dmg:number;combo:number;roll_cd?:number;
  spell?:number;skill_cd?:number;skill_dmg?:number;ammo_cap?:number;ammo_regen?:number;
  backstab?:number;flasks?:number;heal?:number;killheal?:number;reduction?:number;
}
export interface SkillSpec{name:string;dmg:number;cd:number;color:number[];desc?:string}
export interface CombatModifiers{
  branches?:Record<string,string[]>;engravings?:Record<string,string[]>;mastery?:Record<string,number>;
  ranks?:Partial<Record<'valor'|'ritme'|'guarda'|'arcana'|'flux',number>>;
  gear?:Gear[];mutations?:string[];
  guild?:{effect:string;rank:number};relics?:string[];
  dmgLvl?:number;tact?:number;brut?:number;surv?:number;
  hearts?:number;extraFlasks?:number;doubleJump?:boolean;
  ascension?:{tier:number;returning:boolean;gifts:number[]};
}
export interface CombatRules{
  incomingDamage:number[][];floors:Record<string,number>;affixes:Record<string,[string,string,string,string,string,number,string,string]>;
  masteryXp:number;signatures:Record<string,[string,string]>;legends:Record<string,[string,string]>;
  engravings:Record<string,string[]>;
}
export interface Fixture{
  movementProfile?:'agile';
  weaponFootwork?:boolean;
  exploring?:boolean;
  enemyTactics?:number;
  difficultyRules?:{tiers:number[];names:string[];trialHealth:number[];trialNames:string[];fractureNames:string[]};
  practice?:{level:number|null;returning:boolean;trial:number;fracture:number};
  roster?:Record<string,ProfileGroup>;
  bosses?:Record<string,ActorSpec>;
  guardianId?:string;
  startPhase?:number;
  fracture?:number;
  variants?:{rare:Record<string,string>;ascension:string[]};
  duel?:{id:string;size:EnemySize;elite:boolean;pair:boolean;appearance:string};
  modifiers?:CombatModifiers;rules?:CombatRules;
  classes?:Record<string,ClassInfo>;skills?:Record<string,SkillSpec>;
  lightBase:{initial:[number,number,number];target:[number,number,number]};ambient?:{theme:string;kind:string;color:[number,number,number]}|null;torchHeight:number;torches:{x:number;y:number;phase:number}[];initialTime:number;lightSize:[number,number];audio:AudioSpec;revision:string;seed:number;tile:number;grid:string[];camera:[number,number];width:number;height:number;floor:number;player:ActorSpec;actors:ActorSpec[];weapons:Record<string,Weapon>;kit:[string,string];classInfo:ClassInfo;gravity:number;maxFall:number;unit:number;clips:Record<string,Record<string,number>>;geometry:Record<string,{x:number;y:number;height:number}>;art:Record<string,number>;weaponArt:Record<string,{grip:[number,number];fixed:boolean;drawn?:number}>;weaponScale:number;script:Action[][];tint?:number}
export interface Input{held:Set<Action>;pressed:Set<Action>}
export const clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n));
export const approach=(v:number,to:number,d:number)=>v<to?Math.min(to,v+d):Math.max(to,v-d);
export const overlap=(a:Box,b:Box)=>a.x<b.x+b.w&&a.x+a.w>b.x&&a.y<b.y+b.h&&a.y+a.h>b.y;
