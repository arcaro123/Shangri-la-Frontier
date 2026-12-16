export type Action='left'|'right'|'jump'|'dash'|'attack'|'attack2'|'down';
export type Box={x:number;y:number;w:number;h:number};
export interface Weapon{ id:string;name:string;kind:string;style:string;dmg:number;reach:[number,number];startup:number;active:number;recovery:number;kb:number;move:number;combo:number;speed?:number;ammo?:[number,number];tags:string[];lunge?:number;clip?:string|null; }
export interface ActorSpec extends Box {id:string;name:string;sheet:string;category?:string;hp:number;maxHp:number;dmg:number;face:number;flying:boolean;boss:boolean;speed:number;artHeight:number;cool:number;armor:boolean;vulnerability:number;tint?:number;arena?:[number,number];idle?:number;contact?:number;initialTime?:number;patrolDir?:number;ground?:boolean;stepUp?:boolean;home?:[number,number]; }
export interface CueSpec{clips:string[];group:string;gain:number;cooldown:number;gap:number;priority:number}
export interface AudioSpec{events:Record<string,CueSpec>;music:Record<string,string>;musicGain:number}
export interface Fixture{ambient?:{theme:string;kind:string;color:[number,number,number]}|null;torchHeight:number;torches:{x:number;y:number;phase:number}[];initialTime:number;lightSize:[number,number];audio:AudioSpec;revision:string;seed:number;tile:number;grid:string[];camera:[number,number];width:number;height:number;floor:number;player:ActorSpec;actors:ActorSpec[];weapons:Record<string,Weapon>;kit:[string,string];classInfo:{atk_speed:number;speed:number;dmg:number;combo:number;roll_cd?:number};gravity:number;maxFall:number;unit:number;clips:Record<string,Record<string,number>>;geometry:Record<string,{x:number;y:number;height:number}>;art:Record<string,number>;weaponArt:Record<string,{grip:[number,number];fixed:boolean;drawn?:number}>;weaponScale:number;script:Action[][];tint?:number}
export interface Input{held:Set<Action>;pressed:Set<Action>}
export const clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n));
export const approach=(v:number,to:number,d:number)=>v<to?Math.min(to,v+d):Math.max(to,v-d);
export const overlap=(a:Box,b:Box)=>a.x<b.x+b.w&&a.x+a.w>b.x&&a.y<b.y+b.h&&a.y+a.h>b.y;
