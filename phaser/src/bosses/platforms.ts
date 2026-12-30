import {clamp,overlap,type ActorSpec,type Box} from '../core/types';
import type {MovingSurface,Tiles} from '../physics/tiles';
import type {Arena} from '../world/arena';
import type {Enemy} from '../enemies/enemy';
import type {OgreController} from './ogre';
import type {Director} from './director';
import type {MotionKind} from './motion-beats';

type Profile={name:string;fx:string;color:number;tell:number;lead:number;rise:number;impact:MotionKind;cue:string};
const attacks:Record<string,Profile>={
  CapitaBoss:{name:'Ganxo del capità',fx:'hook',color:0xddad78,tell:1.04,lead:14,rise:45,impact:'strike',cue:'heavy'},
  GolemBoss:{name:'Esquerda de granit',fx:'crag',color:0xbba996,tell:1.10,lead:6,rise:48,impact:'impact',cue:'explode'},
  SpiderQueen:{name:'Tensió de seda',fx:'silk',color:0xc2dfa5,tell:1.08,lead:22,rise:42,impact:'strike',cue:'heavy'},
  GhostBoss:{name:'Ressò de l’altra banda',fx:'echo',color:0x9bdffc,tell:1.02,lead:30,rise:54,impact:'cast',cue:'spell'},
  BlackKnight:{name:'Tall del jurament',fx:'slash',color:0xd9868b,tell:.96,lead:20,rise:62,impact:'strike',cue:'heavy'},
  ArchMage:{name:'Runa d’esfondrament',fx:'rune',color:0xcaabfa,tell:1.18,lead:8,rise:64,impact:'cast',cue:'spell'},
  DragonBoss:{name:'Alè de fornal',fx:'fire',color:0xffa151,tell:1.22,lead:24,rise:50,impact:'breath',cue:'explode'},
  KingBoss:{name:'Sentència de la corona',fx:'crown',color:0xade1dd,tell:1.32,lead:14,rise:75,impact:'cast',cue:'spell'}
};
const fortress:Profile={name:'Càrrega del baluard',fx:'shield',color:0xe78f63,tell:1.04,lead:22,rise:45,impact:'strike',cue:'heavy'};
const rematch:Profile={name:'Demolició de la foneria',fx:'hammer',color:0xec8d65,tell:.99,lead:19,rise:56,impact:'impact',cue:'explode'};

// World collision bodies grow along with their sprite, in the expedition
// only; laboratory/native comparison fixtures stay untouched.
const large:Record<string,[number,number]>={
  SpiderQueen:[116,90],GhostBoss:[72,106],BlackKnight:[66,116],ArchMage:[64,122]
};
export function largeGuardian(spec:ActorSpec,id:string){
  const pair=large[id];
  if(!pair)return spec;
  const [w,h]=pair;
  return {...spec,w,h,artHeight:h};
}
export type BossDeck=MovingSurface&{foundation:[number,number];brokenAt?:number};
type DeckStrike={deck:BossDeck;profile:Profile;phase:'tell'|'impact';left:number;from:[number,number]};
const impactTime=.47, recoveryTime=.30;
const middle=(d:BossDeck)=>(d.left+d.right)/2;
/** Each silhouette has its own safe opening. Damage stays at deck height
 * even if its decorative effect runs from the boss to the target. */
export function bossDeckHitboxes({deck:d,profile,from:[sx]}:DeckStrike):Box[]{
  const width=d.right-d.left,left=d.left,center=middle(d),y=d.y+6;
  const box=(cx:number,w:number,h:number):Box=>({x:cx-w/2,y:y-h,w,h});
  switch(profile.fx){
    case 'hook':return [box(center,width*.72,51)];
    case 'crag':return [-1,0,1].map(k=>box(center+k*width*.25,24,49));
    case 'silk':return [box(center,width+18,24)];
    case 'echo':return [box(center,width+36,54)];
    case 'slash':{
      const dir=center>=sx?1:-1;
      return [box(center-dir*width*.27,width*.55,34),box(center+dir*width*.27,width*.57,63)];
    }
    case 'shield':return [box(center,width+18,31)];
    case 'rune':return [.27,.73].map(frac=>box(left+width*frac,23,61));
    case 'fire':return [box(center,width+22,40)];
    case 'hammer':return [-1,1].map(k=>box(center+k*width*.25,28,68));
    case 'crown':return [left+17,center,d.right-17].map(cx=>box(cx,17,75));
    default:return [box(center,width+profile.lead*2,profile.rise)];
  }
}
/** Find deck bays with a full player's worth of headroom, avoiding any
 * pre-existing ledges. This adds zero solid tiles and leaves the floor clear. */
export function bossDecks(tiles:Tiles,left:number,right:number,floor:number){
  const t=tiles.size,width=right-left;
  const result:BossDeck[]=[];
  if(width<272)return result;
  const half=Math.min(60,Math.floor(width*.105));
  for(const [ratio,height] of [[.23,62],[.77,100]]){
    const c=left+width*ratio;
    for(const dy of [0,18,-16,34,-26,52]){
      if(height+dy<48)continue;
      let found=false;
      for(const dx of [0,-t/2,t/2,-t,t]){
        const mid=Math.round(c+dx);
        const deck={left:mid-half,right:mid+half,y:floor-height-dy};
        const footing=(px:number)=>{
          for(let row=Math.ceil((deck.y+19)/t);row<=Math.floor((floor+48)/t);row++)
            if(tiles.tile(Math.floor(px/t),row)==='#')return row*t;
          return null;
        };
        const a=footing(deck.left+15),b=footing(deck.right-15);
        if(a===null||b===null)continue;
        if(deck.left<left+26||deck.right>right-26||result.some(o=>deck.left<o.right+38&&deck.right>o.left-38))continue;
        // Feet can pass under intact decking; a deck at this height still
        // fits two passes of roll and does not create a ceiling obstruction.
        let free=true;
        for(let x=Math.floor((deck.left-5)/t);x<=Math.floor((deck.right+5)/t)&&free;x++){
          for(let y=Math.floor((deck.y-55)/t);y<=Math.floor((deck.y+19)/t);y++){
            const tile=tiles.tile(x,y);
            if(tile!==' '&&tile!=='.'){free=false;break}
          }
        }
        if(!free)continue;
        result.push({...deck,foundation:[a,b]});found=true;break;
      }
      if(found)break;
    }
  }
  return result;
}
type Controller=Director|OgreController;
export class BossPlatforms{
  readonly decks:BossDeck[];
  readonly profile:Profile;
  readonly live:BossDeck[];
  strike?:DeckStrike;
  time=0;
  private perch?:BossDeck;
  private held=0;
  private ready=0;
  constructor(readonly enemy:Enemy,tiles:Tiles,id:string,left:number,right:number,floor:number,isRematch=false,biome?:number){
    this.decks=bossDecks(tiles,left,right,floor);this.live=[...this.decks];
    this.profile=(id==='BlackKnight'&&biome===6?fortress:isRematch?rematch:attacks[id])??attacks.CapitaBoss;
  }
  private tuned(controller:Controller){
    return this.profile.tell+(controller.pace?.warning??0)*.6;
  }
  private cancel(controller:Controller){
    if(this.strike){
      controller.tele=controller.tell=controller.swing=0;
      if('motion' in controller)controller.motion=undefined;
      if(!controller.e.dead){controller.e.enter('idle',0);controller.idle=Math.max(controller.idle,recoveryTime+.25)}
      this.strike=undefined;
    }
  }
  private impact(a:Arena,controller:Controller,s:DeckStrike){
    const {p}=a,e=this.enemy,d=s.deck,{impact,cue}=s.profile,x=middle(d);
    d.brokenAt=this.time;
    this.live.splice(this.live.indexOf(d),1);
    controller.tele=0;controller.swing=impactTime;
    controller.actionAt=controller.time;
    e.enter('attack',impactTime);
    if('markMotion' in controller)controller.markMotion(impact,impactTime);
    a.cues.push(cue);
    a.impact(x,d.y-4);
    // Hit only the high, telegraphed board. Dropping early or jumping clear
    // remains safe. Never punish the player walking along the ground.
    if(p.roll<=0&&p.y+p.h<d.y+14&&bossDeckHitboxes(s).some(b=>overlap(b,p.hurtbox())))
      p.damage(e.spec.dmg*.9,x);
  }
  /** Returns true while a named platform move owns the boss's action slot. */
  step(a:Arena,controller:Controller,dt:number){
    const {p}=a,e=this.enemy;
    this.time+=dt;
    if(e.dead||p.hp<=0){this.cancel(controller);return false}
    const s=this.strike;
    if(s){
      s.left=Math.max(0,s.left-dt);
      if(s.phase==='tell'){
        controller.tele=s.left;
        if(!s.left){
          s.phase='impact';s.left=impactTime;
          this.impact(a,controller,s);
        }
      }else if(!s.left){
        this.cancel(controller);this.ready=this.time+2.8;
        return false;
      }else controller.swing=s.left;
      e.vx=e.vy=0;
      return true;
    }
    const deck=this.live.find(d=>p.cx>=d.left-4&&p.cx<=d.right+4&&Math.abs(p.y+p.h-d.y)<=3);
    if(deck!==this.perch){this.perch=deck;this.held=0}
    else if(deck)this.held+=dt;
    const special=controller.special;
    if(!deck||this.held<.80||this.time<this.ready||
      controller.script||controller.tele>0||controller.swing>0||special.warning>0||special.chain>0||
      ('phaseChange' in controller&&controller.phaseChange>0)||
      (!e.flying&&!e.ground))return false;
    const tell=this.tuned(controller);
    e.vx=e.vy=0;e.face=middle(deck)>=e.cx?1:-1;
    e.enter('windup',tell);controller.tele=controller.tell=tell;
    this.strike={deck,phase:'tell',left:tell,profile:this.profile,from:[e.cx+e.face*e.w*.28,e.cy-e.h*.16]};
    a.cues.push('trap_warning');
    return true;
  }
  get progress(){
    const s=this.strike;
    return s?.phase==='tell'?clamp(s.left/Math.max(.001,this.profile.tell),0,1):null;
  }
}
