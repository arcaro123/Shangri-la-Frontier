import type {SilkThread} from '../bosses/silk-threads';
import type {Signature} from '../bosses/signatures';
import type {bossPace} from '../bosses/progression';
import {Fixture,Input,overlap} from '../core/types';
import {Tiles} from '../physics/tiles';
import {Player} from '../player/player';
import {heavyTouch} from '../enemies/heavy';
import {hangSpider,jumperTouch,splitSlime} from '../enemies/jumpers';
import {Enemy} from '../enemies/enemy';
import {combatProfile} from '../enemies/difficulty';
import {Attack,contact,strikeBox,activeContact,attackDamage,attackCue} from '../combat/attack';
import {Director} from '../bosses/director';
import {OgreController} from '../bosses/ogre';
import type {BossPlatforms} from '../bosses/platforms';
import type {Box,EnemySize} from '../core/types';
import {reflect,meleeTarget,afterMelee} from '../combat/contacts';
import {modifiedDamage,engravingContact,rewardKill} from '../combat/engravings';
import {SkillSystem} from '../combat/skills';
import {shotPool,shoot,fireWeapon,stepProjectiles,explode} from '../combat/projectiles';
import {IMPACT_LIFE,impactMaterial,impactGesture,impactWeight,rememberImpact,type MaterialImpact} from '../combat/material-contact';
export type {Shot} from '../combat/projectiles';
export interface CombatLabel{x:number;y:number;text:string;color:string;life:number}
export interface Spark{x:number;y:number;vx:number;vy:number;life:number;active:boolean}
export type Hazard={box:()=>Box;life:number;dmg:number;delay?:number;maxDelay?:number;arming?:()=>number;thread?:SilkThread;sceneryHits?:WeakSet<Enemy>;color?:number[];visual?:'claw-east'|'claw-west'|'crystal'|'spear'|'royal'|'chest-curse'|'demolition'|'shield-east'|'shield-west'|Signature};
export class Arena{
  /** Opt in for gameplay. The unmodified mode is used by native comparison traces. */
  enemyPolish=false;
  director?:Director;
  bossPlatforms?:BossPlatforms;
  onKill?:(enemy:Enemy,uncredited?:boolean)=>void;
  private readonly fought=new WeakSet<Enemy>();
  hitStructure?:(box:Box)=>boolean;
  hitFeature?:(box:Box,attack:Attack)=>void;
  private spawnIndex=0;
  readonly tiles:Tiles;readonly p:Player;readonly enemies:Enemy[];guardian?:OgreController;readonly cues:string[]=[];readonly lights:{x:number;y:number;life:number}[]=[];readonly hazards:Hazard[]=[];ticks=0;contacts=0;shotsFired=0;damageDealt=0;liveTicks=0;firstAttackInput:number|null=null;firstAttackTick:number|null=null;firstJumpTick:number|null=null;firstDashTick:number|null=null;
  readonly labels:CombatLabel[]=[];
  readonly materialImpacts:MaterialImpact[]=[];
  readonly shots=shotPool();
  readonly skills:SkillSystem;
  readonly bolts:{points:{x:number;y:number}[];life:number}[]=[];
  readonly blasts:{x:number;y:number;radius:number;life:number;kind:string}[]=[];
  readonly sparks:Spark[]=Array.from({length:128},()=>({x:0,y:0,vx:0,vy:0,life:0,active:false}));
  // The comparison scene always has a guardian. Duels only create real actors.
  get ogre(){
    if(!this.guardian)throw Error('No hi ha cap guardià en aquest duel');
    return this.guardian;
  }
  private pending:Enemy[]=[];
  constructor(readonly f:Fixture){
    this.skills=new SkillSystem(this);
    this.tiles=new Tiles(f.grid,f.tile);this.p=new Player(f,f.player,name=>this.cues.push(name));this.enemies=f.actors.map(x=>new Enemy(x,f.seed));
    for(const enemy of this.enemies)if(!enemy.spec.boss&&enemy.spec.sheet==='spider')hangSpider(enemy,this);
    const boss=this.enemies.find(e=>e.spec.boss);
    if(boss)this.bindGuardian(boss);
  }
  bindGuardian(boss:Enemy,pace?:ReturnType<typeof bossPace>){
    const f=this.f;
    this.guardian=undefined;this.director=undefined;
    if(f.guardianId&&f.guardianId!=='CapitaBoss'){
      this.director=new Director(this,boss,f.guardianId,pace);
    }else this.guardian=new OgreController(boss,f,{cue:name=>this.cues.push(name),hazard:(box,life,dmg,delay,color,visual)=>{
      const h:Hazard={box,life,dmg,delay,color,visual};
      if(delay&&visual==='hook-sweep'){
        h.maxDelay=delay;const until=this.guardian!.time+delay;
        h.arming=()=>until-this.guardian!.time;
      }
      this.hazards.push(h);
    },wave:(x,y,d,dmg)=>this.shot(x,y,d*340,0,dmg,0,true,38,26,1.8,'wave'),impact:(x,y)=>this.impact(x,y)},pace)}
  summon(key:string,x:number,bottom:number,size:EnemySize='petit'){
    const spec=this.f.roster?.[key]?.sizes[size];
    if(!spec||!this.director||this.director.e.dead)return;
    const cx=Math.max(spec.w/2,Math.min(this.f.grid[0].length*this.f.tile-spec.w/2,x));
    // Flyer.__init__ starts 40 px above the argument before resizing a 22 px body.
    const y=Math.max(0,bottom-(spec.flying?18:0)-spec.h);
    const child=new Enemy({...combatProfile(this.f,spec),x:cx-spec.w/2,y,home:[cx,y+spec.h/2],
      id:'summon-'+(++this.spawnIndex),ground:false},this.f.seed);
    child.summoner=this.director.e;
    this.pending.push(child);
    return child;
  }
  shot(x:number,y:number,vx:number,vy:number,dmg:number,kb:number,hostile:boolean,w=16,h=8,life=1.2,kind='arrow'){
    return shoot(this,x,y,vx,vy,dmg,kb,hostile,w,h,life,kind);
  }
  impact(x:number,y:number,particles=true){if(this.lights.length<8)this.lights.push({x,y,life:.18});if(!particles)return;for(let i=0;i<8;i++){const s=this.sparks.find(v=>!v.active);if(!s)break;const a=(i*2.399+this.ticks*.71);Object.assign(s,{x,y,vx:Math.cos(a)*150,vy:Math.sin(a)*150,life:.26,active:true})}}
  label(x:number,y:number,text:string,color:string){if(this.labels.length>=32)this.labels.shift();this.labels.push({x,y,text,color,life:.8})}
  private defeated(e:Enemy,uncredited=false){
    if(e.spec.boss){
      this.hazards.length=0;
      for(const s of this.shots)if(s.hostile)s.active=false;
      for(const minion of this.enemies)if(minion.summoner===e&&!minion.dead){
        minion.hp=0;minion.enter('dead',0);this.impact(minion.cx,minion.cy);
      }
      this.pending=this.pending.filter(child=>child.summoner!==e);
    }
    if(e.spec.sheet==='slime')this.pending.push(...splitSlime(e,this));
    // A death is a local disturbance, not a level-wide aggro switch. The
    // walls must permit sight between witness and victim at the kill.
    if(this.f.exploring&&!e.spec.boss&&!e.summoner)for(const witness of this.enemies){
      if(!witness.passive||witness.dead||Math.abs(witness.cx-e.cx)>300||Math.abs(witness.cy-e.cy)>100)continue;
      if(this.tiles.clear(witness.cx,witness.cy,e.cx,e.cy)&&witness.enrage(this.p.cx))
        this.cues.push('heavy');
    }
    if(!uncredited)rewardKill(this,e.lastWeapon);
    this.onKill?.(e,uncredited);
    this.cues.push(e.spec.boss?'die':'hit');
    if(!e.spec.boss&&!uncredited){
      const gain=this.p.onKill();
      if(gain>0)this.label(this.p.cx,this.p.y-6,'+'+Math.trunc(gain),'#6eff8c');
    }
  }
  hit(e:Enemy,dmg:number,face:number,kb:number,tags:readonly string[]=[],spent?:Set<string>,scenery=false){
    const before=e.hp;
    if(e.lastWeapon)dmg=modifiedDamage(this,e,e.lastWeapon,dmg);
    const blocked=!e.dead&&this.director?.e===e&&this.director.block&&e.face===-face&&
       !tags.some(tag=>tag==='magic'||tag==='explosion'||tag==='guard_break');
    if(blocked){
      dmg*=.1;
      this.label(e.cx,e.y-10,'BLOQUEJAT','#c8d2e6');
      this.impact(e.cx+e.face*22,e.cy);
    }
    if(!e.hit(dmg,face,kb,tags,this))return false;
    if(e.hp<before){
      if(!scenery)this.fought.add(e);
      this.contacts++;
      this.damageDealt+=before-e.hp;
      const amount=before-e.hp;
      this.label(e.cx,e.y-4,String(Math.trunc(amount+1e-8)),amount>=20?'#ffeca0':'#ffffff');
    }
    this.cues.push(e.armor?'hit_armor':'hit');
    if(e.dead)this.defeated(e,scenery&&!this.fought.has(e));
    if(e.lastWeapon)engravingContact(this,e,e.lastWeapon,spent);
    const w=!scenery&&this.enemyPolish&&e.lastWeapon ? this.f.weapons[e.lastWeapon] : undefined;
    if(w){
      const d=face<0?-1:1;
      const x=e.cx-d*Math.min(20,e.w*.34),y=e.cy;
      rememberImpact(this.materialImpacts,{x,y,face:d,born:this.ticks,material:impactMaterial(e.spec.sheet,!!e.armor,!!blocked),
        seed:(Math.round(x)*29+this.ticks*631)|0,gesture:impactGesture(w),weight:impactWeight(w)});
    }
    this.impact(e.cx,e.cy,!w);
    return true;
  }
  /** Scenery can hit field enemies, never a guardian or its sealed fight.
   * Trap-only deaths are saved, but never pay embers, healing or mastery. */
  sceneryHit(box:Box,damage:number,x:number,y:number,gate:(e:Enemy)=>boolean=()=>true){
    let hit=false;
    for(const e of this.enemies){
      if(e.dead||e.spec.boss||e.encounterBounds||!overlap(box,e.hurtbox())||!this.tiles.clear(x,y,e.cx,e.cy)||!gate(e))continue;
      e.lastWeapon=null;
      hit=this.hit(e,damage,Math.sign(e.cx-x)||1,85,['guard_break'],undefined,true)||hit;
    }
    return hit;
  }
  attack(a:Attack,prev:number){
    const p=this.p,w=a.weapon,c=this.f.classInfo;
    const damage=attackDamage(a,c.dmg,c.combo,c.spell,p.brut,p.tact,p.dmgLvl);
    if(prev<w.startup&&a.t>=w.startup)this.cues.push(attackCue(w));
    if(w.kind==='melee'){
      if(!activeContact(a,prev))return;
      const box=strikeBox(p,a);
      this.hitFeature?.(box,a);
      let landed=0;
      for(const e of this.enemies){
        if(e.dead||!this.tiles.clear(p.cx,p.cy,e.cx,e.cy)||!contact(a,box,e.spec.id,e.hurtbox()))continue;
        let amount=damage;
        if(w.signature==='llanca'&&Math.abs(e.cx-p.cx)>w.reach[0]*.78)amount*=1.12;
        const bonus=Math.max(w.tags.includes('backstab')?2:1,c.backstab??1);
        if(bonus>1&&e.face===a.face&&!e.spec.boss){
          amount*=bonus;
          this.label(e.cx,e.y-18,'ESQUENA!','#ffdc5a');
        }
        e.lastWeapon=w.id;
        if(this.hit(e,amount,a.face,w.kb,w.tags,a.used??=new Set())){
          meleeTarget(this,a,e);
          landed++;
        }
      }
      // Native hit_targets also intercepts hostile bullets/arrows during a
      // melee contact window. Waves are intentionally excluded.
      for(const s of this.shots){
        if(!s.active||!s.hostile||!['arrow','bullet','magic'].includes(s.kind)||!overlap(box,{x:s.x-s.w/2,y:s.y-s.h/2,w:s.w,h:s.h}))continue;
        if(w.tags.includes('parry')){s.hostile=false;s.vx*=-1.4;s.vy*=-1.4;s.dmg*=3;s.life=2;reflect(this,a);this.label(s.x,s.y-12,'PARAT!','#ffffc8')}
        else s.active=false;
        this.impact(s.x,s.y);
      }
      afterMelee(this,a,landed);
      if(landed&&p.vy>0&&!p.ground)p.vy=Math.min(p.vy,40);
    }else if(!a.fired&&a.t>=w.startup){
      a.fired=true;
      p.castFlash=.15;
      if(w.ammo)p.ammo[w.id]=(p.ammo[w.id]??p.ammoMax(w.id))-1;
      fireWeapon(this,a,damage);
    }
  }
  step(dt:number,inp:Input,crystalWindow=false){
    const tick=this.ticks;
    if(this.p.hp>0)this.liveTicks++;
    if(this.firstAttackInput===null&&inp.held.has('attack'))this.firstAttackInput=tick;
    const hp=this.p.hp;
    if(this.bossPlatforms)this.tiles.setEncounterSurfaces(this.p,this.bossPlatforms.live);
    this.ticks++;this.p.step(dt,inp,this.tiles,(a,t)=>this.attack(a,t),
      ()=>this.skills.input(inp,dt),
      (x,y,r,dmg)=>explode(this,x,y,r,dmg,['explosion'],undefined,'slam'));
    if(this.f.modifiers?.relics?.includes('clock'))this.skills.refund(dt*.15,true);
    if(this.firstAttackTick===null&&this.p.attacks>0)this.firstAttackTick=tick;
    if(this.firstJumpTick===null&&this.p.jumps>0)this.firstJumpTick=tick;
    if(this.firstDashTick===null&&this.p.rolls>0)this.firstDashTick=tick;
    const budget={remaining:1};
    for(const e of this.enemies){
      if(this.f.exploring&&!e.spec.boss&&(Math.abs(e.cx-this.p.cx)>=1150||Math.abs(e.cy-this.p.cy)>=800))continue;
      const alive=!e.dead;
      if(this.director&&e===this.director.e){
        const local=alive?e.advanceEffects(dt):dt;
        const held=this.bossPlatforms?.step(this,this.director,dt)??false;
        this.director.step(local,dt,held);
      }else if(this.guardian&&e===this.guardian.e){
        const local=alive?e.advanceEffects(dt):dt;
        const held=this.bossPlatforms?.step(this,this.guardian,dt)??false;
        this.guardian.step(local,this.p,this.tiles,dt,held);
      }else{
        const crystalField=crystalWindow&&!e.encounterBounds&&e.spec.id.startsWith('field-');
        const nearby=this.enemies.filter(x=>x!==e&&!x.spec.boss&&(x.state==='windup'||x.state==='attack'||x.state==='charge'||x.state==='air'||x.state==='leap'||x.state==='slam'||x.state==='drop'||x.state==='land_attack')
          &&Math.abs(x.cx-e.cx)<520&&Math.abs(x.cy-e.cy)<200).length;
        e.step(dt,this.p,this.f,this.tiles,enemy=>{
          this.cues.push('shoot');
          const aimX=this.enemyPolish?enemy.tx:this.p.cx,aimY=this.enemyPolish?enemy.ty:this.p.cy;
          const dx=aimX-enemy.cx,dy=aimY-enemy.cy-4,n=Math.hypot(dx,dy)||1;
          this.shot(enemy.cx+enemy.face*12,enemy.cy-4,dx/n*430,dy/n*430,enemy.spec.dmg,0,true,16,6,2.5);
        },nearby<(crystalField&&Math.abs(e.cx-this.p.cx)<460&&Math.abs(e.cy-this.p.cy)<145?1:2),budget,this,crystalField);
      }
      if(alive&&e.dead)this.defeated(e);
    }
    stepProjectiles(this,dt);
    for(let i=this.hazards.length-1;i>=0;i--){
      const h=this.hazards[i];
      if(h.delay&&h.delay>0){
        h.maxDelay??=h.delay;
        h.delay=h.arming?h.arming():h.delay-dt;
        if(!h.arming||h.delay>1e-6)continue;
        h.delay=0;h.arming=undefined;
      }
      h.life-=dt;
      if(h.life<=0){this.hazards.splice(i,1);continue}
      const box=h.box();
      const hurt=this.p.hurtbox();
      if(h.dmg>0&&overlap(box,hurt)&&(!h.thread||h.thread.hits(hurt)))this.p.damage(h.dmg,box.x+box.w/2);
      if(h.visual==='chest-curse'){
        h.sceneryHits??=new WeakSet();
        const touched=h.sceneryHits;
        this.sceneryHit(box,h.dmg*this.f.unit,box.x+box.w/2,box.y+box.h/2,e=>{
          if(touched.has(e))return false;
          touched.add(e);return true;
        });
      }
    }
    this.skills.step(dt);
    // Pygame also updates newly defeated actors on the projectile impact tick.
    for(const e of this.enemies)if(e.dead&&!e.spec.boss)e.age+=dt;
    for(const e of this.enemies){if(e.dead||e.stun>0)continue;const dmg=e.spec.boss&&e.state==='charge'?e.spec.dmg:e.spec.sheet==='bat'&&e.state==='attack'?(e.spec.contact??0):jumperTouch(e)||heavyTouch(e);if(dmg&&overlap(e.hurtbox(),this.p.hurtbox())&&this.tiles.clear(e.cx,e.cy,this.p.cx,this.p.cy))this.p.damage(dmg,e.cx)}
    // A defeat triggered by an area hit must not add children to that hit's iteration.
    if(this.pending.length){this.enemies.push(...this.pending);this.pending.length=0}
    if(this.p.hp<hp){this.cues.push('hurt');if(this.p.hp<=0)this.cues.push('die');this.label(this.p.cx,this.p.y-6,'-'+Math.trunc(hp-this.p.hp+1e-8),'#ff5a5a')}
    for(let i=this.labels.length-1;i>=0;i--){const label=this.labels[i];label.life-=dt;label.y-=40*dt;if(label.life<=0)this.labels.splice(i,1)}
    for(let i=this.lights.length-1;i>=0;i--){this.lights[i].life-=dt;if(this.lights[i].life<=0)this.lights.splice(i,1)}
    while(this.materialImpacts.length&&this.ticks-this.materialImpacts[0].born>=IMPACT_LIFE)this.materialImpacts.shift();
    for(const s of this.sparks){if(!s.active)continue;s.life-=dt;if(s.life<=0)s.active=false;else{s.x+=s.vx*dt;s.y+=s.vy*dt;s.vy+=280*dt}}
  }
}
