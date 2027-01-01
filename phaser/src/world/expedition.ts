import {contact} from '../combat/attack';
import {lastCaveExit,wallFallTime,wallOpensAt,kingWallHits} from './king-passage';
import {chestChoice,curseChest,equippedSkills,type ChestChoice,type SkillSlot} from './chest-choice';
import {guardianReward} from '../weapons/guardian-arms';
import {bossPace,campaignBoss} from '../bosses/progression';
import {BossPlatforms,largeGuardian} from '../bosses/platforms';
import {Rewards} from '../progression/rewards';
import {chestWeapon,guardianLoot,lootPool} from '../progression/armory';
import {applyLegacy} from '../progression/guild';
import {blackSunId} from '../weapons/black-sun';
import type {Refuge} from '../campaign/refuge';
import type {Journey} from '../campaign/journey';
import {clamp,overlap,type Action,type ActorSpec,type Box,type Fixture,type Input} from '../core/types';
import {Enemy,type EnemyBounds} from '../enemies/enemy';
import {combatProfile,difficulty} from '../enemies/difficulty';
import {hangSpider} from '../enemies/jumpers';
import {challenge} from '../bosses/challenge';
import {Arena} from './arena';
import {TILE,isCompact,hasFlatArenas,type Landmark,type Region,type Point,type Spawn} from './region';
import {Transit} from './transit';
import {keyName} from '../ui/preferences';
import {BiomeHazards} from './biome-hazards';
import {Pitfalls} from './pitfalls';
import {Features} from './features';
import {closedHoist,discoverHoist,guildHoist,hoistPrompt,useHoist} from './guild-hoist';
import {Sites} from './sites';
import {WeaponLoot} from './weapon-loot';
import {enhancedSecret,secretPads,OFFER_STILL,type SecretPad} from './secret-room';

function profile(f:Fixture,s:Spawn,key:string):ActorSpec{
  const sheet=f.roster![s.id];
  const base=(s.elite?sheet.elites:sheet.sizes)[s.size];
  const spec=combatProfile(f,base,s.level);
  if(s.w&&s.h){spec.w=s.w;spec.h=s.h;spec.artHeight=s.h}
  if(s.variant){
    spec.variant=s.variant;
    spec.name=f.variants?.rare[s.variant]??spec.name;
  }
  const x=s.x-spec.w/2,y=s.y-spec.h;
  return {...spec,id:key,x,y,home:[s.x,y+spec.h/2],...(s.neutral?{neutral:true as const}:{})};
}

/** Build combat data independently of the fixed benchmark and its RNG. */
export function worldFixture(base:Fixture,r:Region,q:URLSearchParams):Fixture{
  const params=new URLSearchParams(q);
  params.set('bioma',String(r.id));
  const f=difficulty(base,params);
  const art=Object.fromEntries(Object.entries(base.art).filter(([name])=>name.startsWith('player_')));
  const needed=new Set(r.enemies.map(o=>o.id));
  for(const o of r.objects){
    for(const add of o.wave??[])needed.add(add.id);
    if(o.reward?.curse)needed.add('Slime');
  }
  const keeper=({1:'Golem',4:'Knight',7:'Skeleton'} as Record<number,string>)[r.id];
  if(keeper)needed.add(keeper);
  for(const id of needed){
    const sheet=f.roster![id].sizes.mitja.sheet;
    for(const [role,total] of Object.entries(f.clips[sheet])){
      const key=sheet+'_'+role;
      art[base.art[key]?key:'motion/'+key]=total;
    }
  }
  for(const o of r.objects)if(o.kind==='boss'&&o.id)Object.assign(art,challenge(f,o.id,1).art);
  const [x,y]=r.start,player={...base.player,x:x-base.player.w/2,y:y-base.player.h,
    face:r.points[r.main[1]][0]<x/TILE-1?-1:1};
  const crystalField=r.id===4&&r.routeLayout?.startsWith('compact-flat-biome');
  const actors=r.enemies.map((s,i)=>{
    const actor=profile(f,s,'field-'+i);
    // Stalactites add a separate damage source on these routes. Ease the
    // regular patrols without moving their save IDs or touching encounters.
    if(crystalField&&!s.elite&&!s.variant){
      actor.dmg*=.82;
      actor.hp*=.88;actor.maxHp*=.88;
      if(actor.contact!==undefined)actor.contact*=.82;
    }
    return actor;
  });
  for(const actor of actors)if(actor.variant){
    for(const [role,count] of Object.entries(f.clips[actor.sheet]))art['motion/rare_'+actor.sheet+'_'+role]=count;
  }
  return {...f,player,actors,grid:r.grid,seed:r.seed,art,exploring:true,enemyTactics:Math.max(0,r.id),torches:[],ambient:null};
}

export function advanceSeal(m:NonNullable<Region['mystery']>,steps:number[],index:number){
  const {rule,answer}=m;
  if(rule==='switch'){
    const next=new Set(steps);
    if(!next.delete(index))next.add(index);
    return {steps:[...next].sort(),solved:answer.length===next.size&&answer.every(v=>next.has(v)),wrong:false};
  }
  if(rule==='choice')return {steps:index===answer[0]?[index]:[],solved:index===answer[0],wrong:index!==answer[0]};
  if(index!==answer[steps.length])return {steps:[],solved:false,wrong:true};
  return {steps:[...steps,index],solved:steps.length+1===answer.length,wrong:false};
}

const idle:Input={held:new Set(),pressed:new Set()};
export class Expedition{
  readonly rewards:Rewards;
  readonly weaponLoot=new WeaponLoot(this);
  readonly skillsOnGround:ChestChoice[]=[];
  pendingChest?:ChestChoice;
  nearbySkill(){
    const {p,tiles}=this.arena;
    let nearest:ChestChoice|undefined,score=Infinity;
    for(const d of this.skillsOnGround){
      const dx=Math.abs(d.x-p.cx),dy=Math.abs(d.y-17-p.cy);
      if(dx>48||dy>44||dx+dy>=score||!tiles.clear(p.cx,p.cy,d.x,d.y-17))continue;
      score=dx+dy;nearest=d;
    }
    return nearest;
  }
  cancelChest(){this.pendingChest=undefined}
  claimChest(selection:SkillSlot){
    const offer=this.pendingChest,a=this.arena,o=offer&&this.r.objects[offer.index];
    if(!offer||!o||!this.skillsOnGround.includes(offer)||a.p.hp<=0||this.active||this.departure)return false;
    const skill=this.f.skills?.[offer.skill],slots=equippedSkills(this);
    if(!skill||slots.includes(offer.skill))return false;
    slots[selection]=offer.skill;
    this.f.classInfo={...this.f.classInfo,skills:slots};
    this.say('Habilitat equipada · '+skill.name);
    this.skillsOnGround.splice(this.skillsOnGround.indexOf(offer),1);
    this.cancelChest();
    a.cues.push('chest');
    return true;
  }
  private readonly ambushChests=new Set<number>();
  readonly transit:Transit;
  readonly pitfalls:Pitfalls;
  readonly hazards:BiomeHazards;
  readonly sites:Sites;
  readonly features:Features;
  readonly hoist:ReturnType<typeof guildHoist>;
  hoistState=closedHoist();
  readonly cleared=new Set<number>();
  readonly visited:number[];
  checkpoint:Point;
  private initial:ActorSpec[];
  arena:Arena;
  notice='';noticeTime=0;
  private routeNotice=false;
  steps:number[]=[];solved=false;cells=0;
  secretReward=false;
  secretPulse?:{kind:'found'|'wrong'|'right'|'solved'|'reward';tick:number};
  private secretFeedback(kind:NonNullable<Expedition['secretPulse']>['kind']){
    if(enhancedSecret(this.r))this.secretPulse={kind,tick:this.arena.ticks};
  }
  secretOffering=false;
  secretPads:SecretPad[]=[];
  secretMeter=0;
  secretPad=-1;
  offerSecret(){
    if(!enhancedSecret(this.r)||!this.solved||this.secretReward||this.secretOffering)return false;
    const anchor=this.r.objects.find(o=>o.id==='vault')??this.r.objects.find(o=>o.id==='stone1');
    if(!anchor)return false;
    this.secretPads=secretPads(this.r,this.f,anchor,lootPool(this.f,this.journey?.home));
    this.secretOffering=this.secretPads.length>0;
    this.secretFeedback('solved');
    return this.secretOffering;
  }
  private stepSecret(dt:number,input:Input){
    const p=this.arena.p;
    if(!enhancedSecret(this.r)||!this.solved||p.hp<=0||this.active||this.departure)return;
    const vault=this.r.objects.find(o=>o.id==='vault');
    if(!this.secretOffering&&!this.secretReward&&vault){
      const inReach=Math.abs(p.cx-vault.x)<85&&Math.abs(p.y+p.h-vault.y)<38&&
        this.arena.tiles.clear(p.cx,p.cy,vault.x,vault.y-24);
      if(this.vault?.dead||inReach)this.finishVault(this.r.objects.indexOf(vault),vault);
    }
    if(!this.secretOffering||this.secretReward)return;
    const still=p.ground&&!p.attack&&!p.roll&&p.stun<=0&&Math.abs(p.vx)<13&&
      !['left','right','jump','dash','attack','attack2','skill1','skill2'].some(a=>input.held.has(a as Action));
    const i=still?this.secretPads.findIndex(o=>Math.abs(o.x-p.cx)<=17&&Math.abs(o.y-(p.y+p.h))<=3):-1;
    if(i!==this.secretPad){this.secretPad=i;this.secretMeter=0;}
    if(i<0)return;
    this.secretMeter=Math.min(1,this.secretMeter+dt/OFFER_STILL);
    if(this.secretMeter<1)return;
    const pad=this.secretPads[i];
    this.weaponLoot.spawn({kind:'chest',x:pad.x,y:pad.y},pad.gear.id,pad.gear);
    this.secretReward=true;this.secretOffering=false;this.secretPad=-1;
    this.arena.cues.push('chest');
    this.secretFeedback('reward');
  }
  encounter=-1;departure=false;refuge?:Refuge;
  wallFall=-1;
  wallHits=0;
  wallStrike?:{x:number;y:number;age:number};
  private wallStrikeTick=-60;
  private strikeKingWall(box:Box,once?:(wall:Box)=>boolean){
    const gate=this.r.kingPassage,a=this.arena,p=a.p;
    if(!gate||!this.cleared.has(gate.boss)||this.wallFall>=0||this.departure||p.hp<=0)return false;
    const wall={x:gate.x,y:gate.floor-gate.height,w:gate.width,h:gate.height};
    if(!overlap(box,wall)||once&&!once(wall))return false;
    // A fan of arrows or a blast off its own projectile is one impact.
    if(a.ticks-this.wallStrikeTick<12)return true;
    this.wallStrikeTick=a.ticks;
    this.wallHits++;
    this.wallStrike={x:gate.x+4,y:clamp(box.y+box.h/2,wall.y+10,gate.floor-11),age:0};
    a.impact(this.wallStrike.x,this.wallStrike.y);
    a.cues.push(this.wallHits===kingWallHits?'explode':'hit_armor');
    if(this.wallHits>=kingWallHits)this.wallFall=0;
    return true;
  }
  private canKickKingWall(){
    const gate=this.r.kingPassage,p=this.arena.p;
    return !!gate&&this.wallFall<0&&this.cleared.has(gate.boss)&&p.ground&&p.cx<=gate.x&&gate.x-p.cx<48&&p.kit.every(id=>{
      const w=this.f.weapons[id];return w.kind!=='melee'&&!!w.ammo&&(p.ammo[id]??p.ammoMax(id))<1;
    });
  }
  private bindKingPassage(){
    if(!this.r.kingPassage)return;
    const a=this.arena,feature=a.hitFeature;
    a.hitFeature=(box,attack)=>{
      feature?.(box,attack);
      this.strikeKingWall(box,wall=>contact(attack,box,'@king-arena-wall',wall));
    };
    a.hitStructure=box=>this.strikeKingWall(box);
  }
  kingCorpse?:Point;
  get kingWallClosed(){return !!this.r.kingPassage&&this.wallFall<wallOpensAt}
  private setKingWall(closed:boolean){
    const gate=this.r.kingPassage;
    if(!gate)return;
    this.arena.tiles.setPassageWall(closed?{
      x:gate.x/TILE,y:(gate.floor-gate.height)/TILE,w:gate.width/TILE,h:gate.height/TILE
    }:undefined);
  }

  restoreKingPassage(remembered?:Point,hits=0){
    const gate=this.r.kingPassage;
    if(!gate||!this.cleared.has(gate.boss))return;
    this.wallHits=hits;
    if(this.wallHits>=kingWallHits){this.wallFall=wallFallTime;this.setKingWall(false);}
    const o=this.r.objects[gate.boss],base=this.f.bosses?.KingBoss;
    if(!base||this.arena.director?.kind==='KingBoss')return;
    const floor=gate.floor,x=clamp(remembered?.[0]??o.x,o.left!+base.w/2,o.right!-base.w/2);
    const corpse=new Enemy({...base,x:x-base.w/2,y:floor-base.h,arena:[o.left!,o.right!]},this.f.seed);
    corpse.hp=0;corpse.enter('dead',0);corpse.age=2;corpse.ground=true;
    this.kingCorpse=[x,floor];this.arena.enemies.push(corpse);
    this.f.guardianId='KingBoss';this.f.floor=floor;
    this.arena.bindGuardian(corpse,bossPace(5,1));
  }
  private stepKingPassage(dt:number){
    const gate=this.r.kingPassage,a=this.arena,p=a.p;
    if(!gate||!this.cleared.has(gate.boss)||p.hp<=0||this.departure)return;
    if(this.wallStrike)this.wallStrike.age+=dt;
    const aligned=Math.abs((p.y+p.h)-gate.floor)<100;
    if(this.wallFall>=0&&this.wallFall<wallFallTime){
      this.wallFall=Math.min(wallFallTime,this.wallFall+dt);
      if(this.wallFall>=wallOpensAt)this.setKingWall(false);
    }
    // Leave control through the last weapon recovery and the wall's initial
    // collapse. The King sequence starts here, not at a hidden portal.
    if(this.wallFall>=wallFallTime&&this.unlocked&&!this.active&&aligned&&p.ground&&
      p.cx>=gate.x-280&&p.cx<=gate.exitX+75){
      this.rewards.settle();this.departure=true;
    }
  }
  private serial=0;
  private vault?:Enemy;
  private hearts=0;
  private wave='';
  private rested=false;
  constructor(readonly f:Fixture,readonly r:Region,history='',readonly journey?:Journey,walkableCabins=false){
    this.visited=[...new Set([...history.split(',').filter(s=>/^[0-7]$/.test(s)).map(Number),r.id])];
    if(journey){
      if(journey.home&&r.id>=0)applyLegacy(journey,f);
      this.cells=journey.cells;
      if(journey.maxHp)f.classInfo={...f.classInfo,hp:journey.maxHp};
      f.modifiers={...f.modifiers,ranks:{...journey.ranks},mutations:journey.mutations.slice(),
        relics:[...journey.equipped],gear:journey.gear??f.modifiers?.gear};
    }
    this.initial=f.actors;
    this.arena=new Arena(f);
    this.setKingWall(true);
    if(journey?.freeArrivalHp!==undefined){
      const p=this.arena.p;p.hp=p.shownHp=Math.min(p.maxHp,journey.freeArrivalHp);
      delete journey.freeArrivalHp;
    }
    if(journey?.blackSunAmmo!==undefined&&f.weapons[blackSunId])this.arena.p.ammo[blackSunId]=journey.blackSunAmmo;
    this.weaponLoot.preparePillars();
    this.transit=new Transit(r,walkableCabins);
    this.pitfalls=new Pitfalls(r);
    this.hazards=new BiomeHazards(r);
    this.sites=new Sites(r,f.fracture??0,!!journey?.free);
    this.features=new Features(this);
    this.bindKingPassage();
    this.hoist=guildHoist(r,this.hazards.items);
    this.rewards=new Rewards(this);
    this.checkpoint=r.start;
    if(r.exitKey)this.say('Agafa la clau daurada amb '+keyName('KeyG')+' · Derrota el guardià',4,true);
    else this.say(f.player.face===1?'Segueix el camí cap a la dreta  →':'←  Segueix el camí cap a l’esquerra',3,true);
  }
  get active(){return this.r.objects[this.encounter]}
  hasExitKey=false;
  get bossesCleared(){return this.r.objects.every((o,i)=>o.kind!=='boss'||this.cleared.has(i))}
  get unlocked(){return this.bossesCleared&&(!this.r.exitKey||this.hasExitKey)}
  private get gateHint(){
    if(this.r.exitKey&&!this.hasExitKey)return 'Falta la clau del bioma per obrir la porta'+(this.bossesCleared?'':' · També cal derrotar els guardians');
    return 'Derrota tots els guardians per accedir a la porta';
  }
  private nearExitKey(){
    const {exitKey:k}=this.r,{p,tiles}=this.arena;
    return k&&!this.hasExitKey&&Math.abs(p.cx-k.x)<=43&&Math.abs(p.y+p.h-k.y)<32&&
      tiles.clear(p.cx,p.cy,k.x,k.y-24);
  }
  get routes(){return this.r.next.filter(n=>!this.visited.includes(n))}
  get fighting(){
    const a=this.arena;
    return !!this.active||a.enemies.some(e=>!e.dead&&!e.passive&&Math.abs(e.cx-a.p.cx)<320&&Math.abs(e.cy-a.p.cy)<180);
  }
  say(message:string,time=3,route=false){this.notice=message;this.noticeTime=time;this.routeNotice=route}
  get visibleNotice(){
    return this.noticeTime>0&&this.arena.p.hp>0&&(!this.active||!this.routeNotice)?this.notice:'';
  }
  setPosition([x,y]:Point){
    const p=this.arena.p;
    p.prevX=p.x=x-p.w/2;p.prevY=p.y=y-p.h;
    p.vx=p.vy=0;p.ground=true;p.safePosition=[p.x,p.y];
  }
  retry(){
    const old=this.arena;
    this.encounter=-1;this.transit.lock();
    for(const l of this.transit.lifts)l.riding=false;
    this.f.guardianId=undefined;
    this.f.actors=this.initial;
    this.f.kit=[...old.p.kit];
    this.arena=new Arena(this.f);
    this.setKingWall(this.kingWallClosed);
    if(old.p.ammo[blackSunId]!==undefined)this.arena.p.ammo[blackSunId]=old.p.ammo[blackSunId];
    this.features.bind();this.bindKingPassage();this.rewards.bind();this.hazards.reset();
    if(this.journey?.home)this.journey.home.defeats++;
    const p=this.arena.p;
    p.hp=p.shownHp=p.maxHp+=this.hearts*20;
    this.vault=undefined;
    this.setPosition(this.checkpoint);
    this.say('Retorn a la foguera');
  }
  private spawn(s:Spawn,prefix:string,bounds?:EnemyBounds,fixed?:string){
    const e=new Enemy(profile(this.f,s,fixed??prefix+(++this.serial)),this.f.seed);
    if(e.spec.sheet==='spider')hangSpider(e,this.arena);
    e.encounterBounds=bounds;e.stayInEncounter(this.arena.tiles);
    e.prevX=e.x;e.prevY=e.y;
    this.arena.enemies.push(e);
    return e;
  }
  private enter(i:number){
    const o=this.r.objects[i],a=this.arena;
    this.encounter=i;
    this.transit.lock({left:o.left!,right:o.right!,floor:o.y});
    if(o.kind==='ambush'){
      this.wave='wave-'+i+'-';
      const bounds={left:o.left!,right:o.right!,top:o.ceiling??o.y-14*TILE,floor:o.y};
      for(const s of o.wave??[])this.spawn(s,this.wave,bounds);
      return;
    }
    const base=this.f.bosses![o.id!];
    const ordinal=this.r.objects.slice(0,i).filter(o=>o.kind==='boss').length;
    const standard=bossPace(this.r.id,ordinal);
    const pace=hasFlatArenas(this.r.routeLayout)?standard:{...standard,distinct:false as const};
    const tier=this.f.difficultyRules?.tiers[this.r.id]??0;
    const factor=this.f.practice&&this.f.modifiers?.ascension&&base.sheet!=='dragon'&&base.sheet!=='king'?1+.3*tier:1;
    const spec=largeGuardian(campaignBoss(base,combatProfile(this.f,base),pace,factor),o.id!);
    if(this.features.seal){spec.hp*=.88;spec.maxHp*=.88}
    const feet=o.y+base.y+base.h-288;
    const x=clamp(o.x,o.left!+spec.w/2,o.right!-spec.w/2);
    const e=new Enemy({...spec,x:x-spec.w/2,y:feet-spec.h,arena:[o.left!,o.right!],
      home:[x,feet-spec.h/2],face:a.p.cx<x?-1:1},this.f.seed);
    this.f.guardianId=o.id;this.f.floor=o.y;
    a.enemies.push(e);a.bindGuardian(e,pace);
    a.bossPlatforms=new BossPlatforms(e,a.tiles,o.id!,o.left!,o.right!,o.y,!!pace.rematch,this.r.id);
    // The lower City arena in old compact layouts still has descent
    // ledges overhead. Its ogre must return to the floor after a pounce.
    if(a.guardian&&this.r.id===7&&(this.r.routeLayout==='compact'||this.r.routeLayout==='compact-alt'))
      a.guardian.skipLedges=true;
    a.cues.push('boss');
  }
  private encounters(){
    const a=this.arena,p=a.p;
    if(!this.active){
      if(this.transit.riding)return;
      const i=this.r.objects.findIndex((o,index)=>
        (o.kind==='boss'||o.kind==='ambush')&&!o.inactive&&!this.cleared.has(index)&&
        p.cx>o.left!+52&&p.cx<o.right!-52&&p.cy>o.y-290&&p.cy<o.y+32&&
        // Let the player finish the last ledge of a bent approach before
        // locking the arena; its ceiling is not part of the fight.
        (!isCompact(this.r.routeLayout)||p.y+p.h>=o.y-92||
          !this.r.climbs?.some(c=>c.bend&&c.low===o.y&&Math.abs(c.x-p.cx)<8*TILE)));
      if(i>=0)this.enter(i);
      return;
    }
    const o=this.active;
    const boss=(a.director??a.guardian)?.e;
    if(o.kind==='boss'?boss?.dead:!a.enemies.some(e=>!e.dead&&e.spec.id.startsWith(this.wave))){
      const index=this.encounter;
      this.cleared.add(index);this.encounter=-1;this.transit.lock();
      if(o.kind==='boss'&&this.journey){
        const j=this.journey;
        j.owned.add(['memory','heart','compass','clock','seed','clock','memory','heart'][this.r.id]);
        if(j.equipped.has('memory'))this.cells+=j.equipped.has('seed')?30:20;
      }
      if(o.kind==='ambush'&&o.reward){
        this.addAmbushChest(this.r.objects.indexOf(o));
        if(!this.journey?.free)p.flasks=Math.min(p.maxFlasks,p.flasks+1);a.cues.push('pickup');
        this.say('Emboscada superada · Obre el cofre de recompensa');
      }else if(o.kind==='boss'){
        const ordinal=this.r.objects.slice(0,index).filter(o=>o.kind==='boss').length;
        const relic=guardianReward(this.r.id,ordinal,o.id??'');
        const found=relic&&Object.hasOwn(this.f.weapons,relic.id)?relic:undefined;
        const h=this.journey?.home, reward=found?guardianLoot(this.f,h,found.id,this.r.seed):undefined;
        if(reward?.item)this.weaponLoot.spawn({kind:'chest',x:o.x,y:o.y},reward.item.id,reward.item);
        if(o.id==='KingBoss'&&this.r.kingPassage&&boss)this.kingCorpse=[boss.cx,this.r.kingPassage.floor];
        const gate=o.id==='KingBoss'&&this.r.kingPassage?'Trenca el mur de la dreta':this.unlocked?'Portal obert':this.bossesCleared&&this.r.exitKey?'Busca la clau del bioma':'';
        const loot=reward?.item
          ? (reward.first?'Arma del guardià':'Botí temperat')+' · '+this.f.weapons[reward.item.id].name
          : 'Guardià derrotat';
        this.say([loot,reward?.first&&h&&!this.journey?.free?'Plànol disponible per comprar':'',gate].filter(Boolean).join(' · '),4);
      }
    }else{
      p.x=clamp(p.x,o.left!,o.right!-p.w);
      if(p.y+p.h>o.y+3)this.setPosition([p.cx,o.y]);
    }
  }
  /** Recreate already earned ambush chests when restoring their checkpoint. */
  addAmbushChest(i:number){
    const o=this.r.objects[i];
    if(o?.kind!=='ambush'||!o.reward||this.ambushChests.has(i))return;
    this.ambushChests.add(i);
    this.r.objects.push({kind:'chest',x:o.x,y:o.y,name:o.name,id:o.reward.id??o.reward.kind,reward:o.reward});
  }
  private nearest(){
    const {p,tiles}=this.arena;
    let best=-1,score=Infinity;
    for(const [i,o] of this.r.objects.entries()){
      if(o.id===lastCaveExit||o.kind==='retired-cache'||o.kind==='trap'||o.kind==='boss'||o.kind==='ambush'||o.reward?.pillars||this.cleared.has(i))continue;
      if(o.kind==='lore'&&(!this.transit.found.size||(!this.solved&&(o.id==='return'||o.id==='vault'))))continue;
      const dx=Math.abs(p.cx-o.x),dy=Math.abs(p.cy-o.y+24);
      if(dx>(o.kind==='lore'?38:55)||dy>48||dx+dy>=score||!tiles.clear(p.cx,p.cy,o.x,o.y-24))continue;
      best=i;score=dx+dy;
    }
    return best;
  }
  private guarded(o:Landmark){
    const key=o.reward?.vault_guard;
    if(key===undefined)return false;
    const index=this.r.enemies.findIndex(e=>e.key===key);
    return index>=0&&this.arena.enemies.some(e=>e.spec.id==='field-'+index&&!e.dead);
  }
  get prompt(){
    const p=this.arena.p;
    if(p.hp<=0||this.active)return '';
    if(this.transit.riding)return '';
    if(this.transit.waiting(p))return 'Espera a la marca · L’ascensor està arribant';
    if(this.nearExitKey())return keyName('KeyG')+'   Agafa la clau del bioma';
    const nearby=this.weaponLoot.nearest();
    if(nearby)return keyName('KeyG')+'   '+(nearby.pillar===undefined?'Compara les armes':this.f.weapons[nearby.gear.id].name+' · Compara');
    const skill=this.nearbySkill();
    if(skill)return keyName('KeyG')+'   '+(this.f.skills?.[skill.skill]?.name??'Habilitat')+' · Compara';
    if(this.canKickKingWall())return keyName('KeyG')+'   Dona una puntada al mur';
    const o=this.r.objects[this.nearest()];
    const l=this.transit.near(p);
    if(l&&o?.kind!=='chest'){
      if(Math.abs(l.y-p.y-p.h)>=12)return keyName('KeyG')+'   Crida l’ascensor i espera a la marca';
      return '';
    }
    if(!o){
      const feature=this.features.near();
      return feature?'G   '+feature.name:hoistPrompt(this);
    }
    if(o.kind==='bench')return 'G   Descansa a la foguera';
    if(o.kind==='portal')return this.unlocked?keyName('KeyG')+'   Travessa el portal':'Portal tancat · '+this.gateHint;
    if(o.kind==='chest'){
      if(this.guarded(o))return 'Cofre tancat · Derrota el guardià de la cambra';
      const key=keyName('KeyG')+'   ';
      if(o.reward?.curse)return key+'Obre el cofre trampa · Esquiva el pols';
      return key+'Obre el cofre'+(o.reward?.kind==='weapon'?'':' · '+o.name);
    }
    return 'G   '+(o.name??'Cor de vida');
  }
  private lore(i:number,o:Landmark){
    const m=this.r.mystery!;
    if(o.id==='clue')this.say(this.solved?m.story:m.clue,8);
    else if(o.id==='return'){
      const [x,y]=this.r.secrets[0].mouth;
      this.setPosition([(x+.5)*TILE,y*TILE]);this.say('Entrada del passadís secret');
    }else if(o.id==='vault')this.finishVault(i,o);
    else if(this.solved){
      if(!this.r.objects.some(item=>item.id==='vault'))this.offerSecret();
      this.say(m.story,6);
    }else{
      const answer=advanceSeal(m,this.steps,Number(o.id!.slice(-1)));
      this.steps=answer.steps;this.solved=answer.solved;
      this.secretFeedback(this.solved?'solved':answer.wrong?'wrong':'right');
      if(this.solved){
        if(this.journey?.home)this.features.fragments+=this.journey.home.record(this.journey,this.r.id);
        // Some seeds have no safe space behind the seal. The offerings open
        // here instead of forcing the player to look for an unbuilt vault.
        if(!this.r.objects.some(item=>item.id==='vault'))this.offerSecret();
      }
      this.say(this.solved?'Segell resolt · '+m.story:answer.wrong?'El segell es reinicia. Torna a llegir la pista.':
        'Segell · '+(this.steps.map(j=>m.symbols[j]).join(' / ')||'Apagat'),this.solved?7:3);
    }
  }
  private finishVault(i:number,o:Landmark){
    if(this.cleared.has(i))return;
    const m=this.r.mystery!;
      const id:Record<number,string>={1:'Golem',4:'Knight',7:'Skeleton'};
      const fixed='vault-guardian-'+this.r.id;
      const before=this.rewards.defeated.has(fixed)||[...this.rewards.defeated].some(key=>/^vault-\d+$/.test(key));
      if(id[this.r.id]&&!this.vault&&!before&&m.spawn){
        const [x,y]=m.spawn;
        this.vault=this.spawn({id:id[this.r.id],x,y,level:0,elite:false,size:'mitja'},'vault-',undefined,fixed);
        this.vault.cool=1.4;
      }
      if(this.vault&&!this.vault.dead)return;
      this.cleared.add(i);this.journey?.records.add(this.r.id);
      if(id[this.r.id]&&(before||this.vault?.dead)&&this.journey&&!this.journey.guardians.has(this.r.id)){
        if(this.journey.home)this.features.fragments+=2;
        this.journey.guardians.add(this.r.id);
      }
      this.offerSecret();
      this.say(m.story,7);
  }
  use(dir=0){
    const a=this.arena,p=a.p;
    if(p.hp<=0||this.active||this.transit.riding||this.departure||this.features.choice||this.pendingChest)return false;
    if(!dir){
      if(this.nearExitKey()){
        this.hasExitKey=true;
        this.say(this.unlocked?'Clau trobada · Portal obert':'Clau trobada · Derrota els guardians',4);
        a.cues.push('pickup');
        return true;
      }
      const drop=this.weaponLoot.nearest();
      if(drop){this.weaponLoot.choose(drop);return true}
      const skill=this.nearbySkill();
      if(skill){this.pendingChest=skill;return true}
      if(this.hazards.light(a))return true;
    }
    const i=this.nearest(),o=this.r.objects[i];
    if((dir||o?.kind!=='chest')&&this.transit.use(p,dir)){a.cues.push('lift');if(!this.transit.riding)this.say('L’ascensor és de camí · Espera a la marca',2);return true}
    if(dir)return false;
    if(this.canKickKingWall()&&this.strikeKingWall({x:p.cx,y:p.cy-5,w:50,h:30}))return true;
    if(!o)return this.features.use()||useHoist(this);
    if(o.kind==='bench'){
      if(!this.rested&&this.journey?.equipped.has('seed')){this.cells+=10;this.rested=true}
      this.checkpoint=[o.x,o.y];p.hp=p.maxHp;
      if(this.journey?.free)this.say('Punt de desament · Vida recuperada, sense recarregar flascons');
      else{
        p.flasks=Math.max(1,p.maxFlasks-((this.f.fracture??0)>=2?1:0));this.say('Foguera activada · Vida i flascons recuperats');
      }
    }else if(o.kind==='heart'){
      this.hearts++;p.maxHp+=20;p.hp=Math.min(p.maxHp,p.hp+40);this.cleared.add(i);this.say('Vida màxima +20');
    }else if(o.kind==='portal'){
      if(this.unlocked){this.rewards.settle();this.departure=true}
      else {this.say(this.gateHint);return false}
    }else if(o.kind==='chest'){
      const item=o.reward;
      if(this.guarded(o)){
        this.say('Derrota el guardià de la cambra per obrir el cofre.');
        return false;
      }
      const offer=chestChoice(this,i);
      if(offer)this.skillsOnGround.push(offer);
      if(item?.bonusEmbers)this.rewards.earn(o.x,o.y-19,item.bonusEmbers,true);
      if(item?.kind==='cells')this.rewards.earn(o.x,o.y-19,item.n??0,true);
      let found=offer?this.f.skills?.[offer.skill]?.name:o.name;
      if(item?.id&&item.kind==='weapon'){
        const id=chestWeapon(this.f,this.journey?.home,item.id,this.r.seed,this.r.id,o.x,o.y);
        if(id&&Object.hasOwn(this.f.weapons,id)){this.weaponLoot.spawn(o,id);found=this.f.weapons[id].name}
      }
      this.cleared.add(i);this.say('Cofre · '+found);
      if(item?.curse){
        if(item.guard){
          const [x,y]=item.guard,level=this.f.difficultyRules!.tiers[this.r.id];
          this.spawn({id:'Slime',x,y,level,size:'petit',elite:false},'chest-');
        }
        curseChest(this,o);
        this.say('Cofre trampa · Surt de la marca abans del pols!',3);
      }
    }else if(o.kind==='lore')this.lore(i,o);
    a.cues.push(o.kind==='bench'?'rest':o.kind==='portal'?'portal':o.kind==='chest'?'chest':'pickup');
    return true;
  }
  step(dt:number,input:Input){
    if(this.features.choice||this.pendingChest)return;
    this.noticeTime=Math.max(0,this.noticeTime-dt);
    const a=this.arena,p=a.p,found=this.transit.found.size;
    const site=this.sites.step(a,dt,!!this.active||this.transit.riding);
    p.biomeSpeed=site.speed;
    p.terrainTraction=this.hazards.traction;
    if(site.message)this.say(site.message,site.duration);
    if(site.reward){this.cells+=site.reward;a.cues.push('pickup')}
    this.transit.prepare(p,a.tiles);
    if(this.transit.riding)p.invuln=Math.max(.15,p.invuln);
    a.step(dt,this.transit.fixedRide?idle:input,this.hazards.crystalWindow(a,p.cx,p.y+p.h));
    if(this.journey&&p.ammo[blackSunId]!==undefined)this.journey.blackSunAmmo=p.ammo[blackSunId];
    this.transit.step(p,dt,a.tiles);
    if(this.transit.found.size>found){
      const h=this.journey?.home;
      if(h&&!h.found.includes(this.r.id))h.found.push(this.r.id);
      this.secretFeedback('found');
      if(!enhancedSecret(this.r))this.say('Passadís secret descobert');
    }
    this.rewards.update(dt);
    if(!this.transit.riding){this.pitfalls.step(a,dt);this.features.step(dt)}
    if(p.hp>0)this.encounters();
    this.stepKingPassage(dt);
    this.hazards.step(a,dt,!!this.active||this.transit.riding||this.departure);
    if(this.hazards.notice)this.say(this.hazards.notice,2.4);
    this.stepSecret(dt,input);
    discoverHoist(this);
  }
}
