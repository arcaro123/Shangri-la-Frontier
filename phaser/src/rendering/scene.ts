import {RushGait,rushKind} from '../animations/rush-gait';
import {RushCels} from './rush-cels';
import {preloadKingArmor} from './king-armor';
import {preloadKingRest} from './king-rest-cel';
import {loadKingMeadow} from './king-meadow-art';
import {playFinalCollapse} from './final-collapse';
import {finalAscentRegion} from '../world/final-ascent-region';
import {ascentCheckpoint,nextAscent,type AscentStage} from '../campaign/final-ascent';
import {practiceGuardianPace} from '../bosses/progression';
import {CombatInput} from '../core/combat-input';
import {installAirStep} from '../animations/air-step';
import {hideLoading} from '../ui/loading';
import {bossContactY} from '../animations/boss-rig';
import {bossContactEffects,bossProjectileEffect} from './boss-contact-effects';
import {BossCels} from './boss-cels';
import {SpiderPounceCels,pounceContrast} from './spider-pounce';
import {spiderPounce} from '../animations/spider-pounce';
import {drawBossPlatforms} from './boss-platform-view';
import {groundShadow} from './ground-shadow';
import {bossBody,type BossBodyInput} from '../animations/boss-body';
import {bossTick} from '../animations/boss-frames';
import {guardianArticulation} from '../animations/guardian-articulation';
import {GuardianPresence} from '../animations/guardian-presence';
import {guardFamily} from '../animations/guardian-performance';
import {drawGuardianPresence} from './guardian-presence';
import {GuardianInbetweenCels} from './guardian-inbetween-cels';
import {guardianAirPose} from '../animations/guardian-inbetweens';
import {bossMotionEffects} from './boss-motion-effects';
import {drawOgreBrace,drawOgreCross} from './ogre-readability';
import {ogreAttackNames,ogreCross} from '../bosses/ogre';
import {campaignGuardianCue} from '../bosses/campaign-cues';
import {restore,resumeQuery,snapshot} from '../saves/snapshot';
import {sessions} from '../saves/slots';
import {Hall,loadHall} from '../sanctuary/hall';
import {prologue} from '../narrative/intro';
import {options} from '../ui/options';
import {deathScreen} from '../ui/death';
import {translate,prefs} from '../ui/preferences';
import type {Journey} from '../campaign/journey';
import Phaser from 'phaser';
import {Fixture,Action,Input} from '../core/types';
import {Arena} from '../world/arena';
import {Expedition} from '../world/expedition';
import {travelURL,type Region} from '../world/region';
import {discovery} from '../ui/discovery';
import {FieldView} from './field-view';
import {loadLandscape} from './landscape';
import {loadLandmarks} from './landmarks';
import {DT,FixedClock} from '../core/clock';
import {Metrics} from '../core/metrics';
import {playerPose,enemyPose,enemyFacing,enemyAlpha,enemyTraversalPose,enemyRushStep,playerFallCutPose,Pose} from '../animations/poses';
import {EnemyJumpFlow} from '../animations/enemy-jump';
import type {CreatureCadence} from '../animations/creature';
import {EnemyCels} from './enemy-cels';
import {GuardianFlow} from '../animations/guardian';
import {sampleGuardian,type GuardianFrame} from '../animations/guardian-layer';
import {guardianEffects,hazardEffect,rgb} from './guardian-effects';
import {heldWeaponOrigin,weaponFrame} from '../animations/grip';
import {PlayerAttackFlow} from '../animations/player-attack-flow';
import {LocomotionFlow,presentCycle} from '../animations/locomotion-flow';
import {EnemyTransition} from '../animations/enemy-transition';
import {starterHeldArt} from '../weapons/starter-held-art';
import {rollGhostAlpha} from '../animations/player-motion';
import {airParticles} from './ambient';
import {BackdropPipeline,LightPipeline} from './world-pipelines';
import {ink} from './world-material';
import {ArenaLighting} from './lighting';
import {drawCombatEffects} from './combat-effects';
import {drawWeaponFx,portraitGrip} from './weapon-fx';
import {MotionFX} from './motion-fx';
import {attackTell} from '../enemies/tells';
import {drawAttackSignal} from './attack-signals';
import {drawEnemyPerformance,enemyPerformance} from './enemy-performance';
import {openBestiary} from '../ui/bestiary';
import {beastKey,freeBestiary,recordFree} from '../ui/bestiary-record';
import {privateLab,openWorkbench} from '@vortexLab';
import {openLoadout} from '../ui/loadout-dialog';
import {swapWeapons} from '../ui/weapon-swap';
import {chooseChestReward} from '../ui/chest-choice';
import {finishOf} from '../weapons/gear';
import {CombatHud} from './combat-hud';
import {ArenaAudio} from '../audio/mixer';
import {offline,imageURL,loadFixture} from '../core/fixture';
declare global{interface Window{vortexPreview?:{ready:boolean;tick:number;captured?:number;report?:unknown;renderer:string}}}
export class CombatScene extends Phaser.Scene{
  arena!:Arena;clock=new FixedClock();metrics=new Metrics();previous=new Set<Action>();private readonly combatInput=new CombatInput();sprites:Phaser.GameObjects.Sprite[]=[];weapon!:Phaser.GameObjects.Image;lighting!:ArenaLighting;audio!:ArenaAudio;effects!:Phaser.GameObjects.Graphics;hud!:CombatHud;bench=!!offline||new URLSearchParams(location.search).has('bench');last=0;simCost=0;renderStart=0;frameDt=0;finished=false;armed=false;
  private choosing=false;
  private diedAt?:number;
  private depart=(url:string)=>{this.leaving=true;this.travel!(url)};
  private lastSave=0;
  private leaving=false;
  private endingAccepted=false;
  private saveEnding(){
    this.endingAccepted=true;
    const session=this.journey&&sessions.get(this.journey);
    if(this.journey)session?.save(this.journey);
    return session?.error??'';
  }
  private persist(){
    if(!this.leaving&&this.arena.p.hp>0&&this.journey?.home&&this.run){
      if(this.endingAccepted){this.saveEnding();return}
      sessions.get(this.journey)?.save(this.journey,this.run,this.field instanceof FieldView?this.field.map:undefined);
      this.lastSave=this.arena.ticks;
    }
  }
  private fpsLabel?:Phaser.GameObjects.Text;
  private theme(){
    const r=this.region;
    if(!r)return 'coves';
    if(r.id===-1)return 'santuari';
    const x=Math.floor(this.arena.p.cx/32);
    return r.exterior&&x>=r.exterior[0]&&x<r.exterior[1]?'exterior':r.theme;
  }
  private flow=new GuardianFlow();
  private bossFrame?:GuardianFrame;
  private bossArchitecture?:Phaser.GameObjects.Graphics;
  private bossCels?:BossCels;
  private spiderCels?:SpiderPounceCels;
  private spiderContrast?:Phaser.GameObjects.Graphics;
  private guardianPresence=new WeakMap<object,GuardianPresence>();
  private guardianCels?:GuardianInbetweenCels;
  private guardianTouch=new WeakMap<object,{time:number;ground:boolean;vy:number;landing:number}>();
  private bossHeld=new WeakMap<object,{tick:number;pose:Pose;face:number}>();
  private previousBoss?:Phaser.GameObjects.Sprite;
  private monument?:Phaser.GameObjects.Image;
  private interrupted=false;
  private captureTick=Number(new URLSearchParams(location.search).get('capture')??0);
  private poses=new WeakMap<Phaser.GameObjects.Sprite,string>();
  private weaponKey='';
  private readonly attackFlow=new PlayerAttackFlow();
  private readonly playerLocomotion=new LocomotionFlow();
  private readonly enemyLocomotion=new WeakMap<object,EnemyTransition>();
  private readonly rushes=new WeakMap<object,RushGait>();
  private rushCels?:RushCels;
  private readonly enemyJumps=new WeakMap<object,EnemyJumpFlow>();
  private enemyCels?:EnemyCels;
  private readonly enemyCadence:CreatureCadence={next:-1,fraction:0};
  private torches:Phaser.GameObjects.Sprite[]=[];
  private bossStatus!:Phaser.GameObjects.Text;
  private statusPlate!:Phaser.GameObjects.Graphics;
  private combatLabels:Phaser.GameObjects.Text[]=[];
  private warnings:Phaser.GameObjects.Image[]=[];
  private shadows:Phaser.GameObjects.Ellipse[]=[];
  private rollGhosts:Phaser.GameObjects.Sprite[]=[];
  private air!:Phaser.GameObjects.Graphics;
  private movementFX=new MotionFX();
  private signals!:Phaser.GameObjects.Graphics;
  trace:{tick:number;x:number;y:number;hp:number;shownHp:number;enemyPoses:{actor:number;kind:string;pose:{sheet:string;index:number;face:number;alpha:number}|null;visual:{time:number;state:string;vx:number;vy:number;face:number;hp:number;age:number;timer:number;walkPhase:number|null;hurtUntil:number;shotAt:number|null}}[];playerPose:{sheet:string;index:number;face:number};playerVisual:{ground:boolean;vx:number;vy:number;anim:number;roll:number;stun:number;hurt:number;jump:number;land:number;stride:number|null;transition:number;attack:{id:string;t:number;combo:number}|null};bossPose:{sheet:string;index:number;face:number}|null;bossVisual:{time:number;tele:number;swing:number;actionAge:number;stateAge:number};enemyHp:number[];contacts:number;grossDamage:number;actors:{kind:string;x:number;y:number;vx:number;vy:number;state:string;hp:number}[]}[]=[];
  private run?:Expedition;
  private field?:FieldView|Hall;
  constructor(readonly f:Fixture,readonly region?:Region,readonly journey?:Journey,readonly travel?:(url:string)=>void){super('combat')}
  preload(){
    const image=(name:string)=>this.load.image(name,imageURL(name));
    if(this.region?.id===-1)loadHall(this,this.journey!.home!);
    else if(this.region){
      loadLandscape(this,this.region);loadLandmarks(this,this.region);
      if(this.region.kingPassage){loadKingMeadow(this);preloadKingRest(this);}
    }else this.load.image('arena',imageURL(this.f.guardianId?'motion/chamber':'arena'));
    if(this.f.guardianId==='KingBoss'||this.region?.id===5){
      for(let phase=1;phase<=3;phase++)image('motion/monument_'+phase);
      if(!this.bench)preloadKingArmor(this);
    }
    for(const name of ['hud-portrait','vignette','warning-direct'])image(name);
    if(!this.region){
      for(const name of ['static-light','player-direct','player-field','impact-direct','impact-field','wave-direct','wave-field'])image(name);
      this.load.spritesheet('torch',imageURL('torch'),{frameWidth:20,frameHeight:this.f.torchHeight});
    }
    if(!this.bench)ArenaAudio.preload(this,this.f.audio,this.region);
    for(const name of Object.keys(this.f.art)){
      const dragon=name.startsWith('motion/dragon_'),king=name.startsWith('motion/king_');
      this.load.spritesheet(name,imageURL(name),{frameWidth:dragon||king?144:128,frameHeight:dragon?120:king?144:128});
    }
    for(const [id,art] of Object.entries(this.f.weaponArt)){
      image('hud-weapon_'+id);
      image('weapon_'+id);
      if(art.drawn!==undefined)image('weapon_'+id+'_drawn');
      if(!this.bench)for(const drawn of [false,true]){
        const held=starterHeldArt(id,drawn);
        if(held)this.load.image('held_'+id+(drawn?'_drawn':''),held);
      }
    }
  }
  private airStepArt=false;
  create(){
    if(!this.bench){
      this.airStepArt=installAirStep(this.textures);
      this.bossCels=new BossCels(this.textures);
      this.enemyCels=new EnemyCels(this.textures);
      this.events.once(Phaser.Scenes.Events.DESTROY,()=>this.enemyCels?.destroy());
      this.events.once(Phaser.Scenes.Events.DESTROY,()=>this.bossCels?.destroy());
    }
    this.f.weaponFootwork=!this.bench;
    const pipelines=(this.game.renderer as Phaser.Renderer.WebGL.WebGLRenderer).pipelines;
    pipelines.add('BackdropPipeline',new BackdropPipeline(this.game));
    pipelines.add('LightPipeline',new LightPipeline(this.game));
    if(this.region){
      this.run=new Expedition(this.f,this.region,new URLSearchParams(location.search).get('ruta')??'',this.journey,!this.bench);
      this.field=this.region.id===-1?new Hall(this,this.run,this.depart,()=>this.pauseGame('So i pantalla')):new FieldView(this,this.run,this.depart);
    }
    this.arena=this.run?.arena??new Arena(this.f);
    if(!this.bench&&!this.region&&this.f.guardianId&&
      new URLSearchParams(location.search).get('guardia')===this.f.guardianId){
      const boss=this.arena.enemies.find(e=>e.spec.boss);
      if(boss)this.arena.bindGuardian(boss,practiceGuardianPace(this.f.guardianId));
    }
    this.arena.enemyPolish=!this.bench;
    const session=this.journey&&sessions.get(this.journey);
    if(session&&this.run){
      if(session.checkpoint&&this.field instanceof FieldView){
        restore(this.run,session.checkpoint,this.field.map);
        session.checkpoint=undefined;
      }
      const save=()=>this.persist();
      const changed=()=>{if(this.field instanceof Hall)queueMicrotask(save)};
      window.addEventListener('pagehide',save);
      document.addEventListener('click',changed);
      this.events.once(Phaser.Scenes.Events.DESTROY,()=>{
        window.removeEventListener('pagehide',save);document.removeEventListener('click',changed);
      });
      this.persist();
    }
    if(this.run&&this.region&&this.region.id>=0&&!this.journey?.home&&!privateLab){
      const previous=this.arena.onKill;
      this.arena.onKill=(e,uncredited)=>{
        previous?.(e,uncredited);
        if(uncredited)return;
        const key=e.spec.boss?this.arena.f.guardianId:beastKey(e.spec.sheet);
        if(key)recordFree(key);
      };
    }
    this.cameras.main.setZoom(this.game.canvas.width/this.f.width).centerOn(this.f.width/2,this.f.height/2);
    if(this.region?.ascent!==undefined)this.cameras.main.fadeIn(prefs.reduceMotion?140:500,7,11,19);
    if(!this.region)this.add.image(0,0,'arena').setOrigin(0).setPipeline('BackdropPipeline');
    if(this.arena.director){
      this.bossFrame=sampleGuardian(this.arena.director,this.flow,!this.bench&&!prefs.reduceMotion);
      if(this.f.guardianId==='KingBoss'){
        this.monument=this.add.image(this.region?this.arena.director.e.cx:this.f.width/2,this.f.floor,'motion/monument_1').setOrigin(.5,1);
      }
      if(this.arena.director.major)this.previousBoss=this.add.sprite(0,0,'player_idle',0).setDepth(.95).setVisible(false);
    }
    this.torches=this.f.torches.map(t=>this.add.sprite(t.x,t.y,'torch',0).setOrigin(0));
    this.warnings=this.arena.enemies.map(()=>this.add.image(0,0,'warning-direct').setDepth(6).setBlendMode(Phaser.BlendModes.ADD).setVisible(false));
    this.shadows=this.arena.enemies.map(e=>this.add.ellipse(e.cx,e.y+e.h,Math.floor(e.w*1.15/4)*4||8,8,ink,.55).setVisible(!e.flying));
    for(const _ of [this.arena.p,...this.arena.enemies])this.sprites.push(this.add.sprite(0,0,'player_idle',0));
    this.weapon=this.add.image(0,0,'weapon_espasa').setScale(this.f.weaponScale);
    this.effects=this.add.graphics();
    this.statusPlate=this.add.graphics().setDepth(9);
    this.bossStatus=this.add.text(0,0,'',{fontFamily:'sans-serif',fontSize:'10px',color:'#d79e67'}).setOrigin(.5,0).setVisible(false);
    this.combatLabels=Array.from({length:32},()=>this.add.text(0,0,'',{fontFamily:'sans-serif',fontSize:'13px',color:'#ffffff',shadow:{offsetX:1.3,offsetY:1.3,color:'#000000',fill:true}}).setOrigin(.5,0).setDepth(10).setVisible(false));
    this.air=this.add.graphics().setDepth(5);
    this.signals=this.add.graphics().setDepth(8);
    if(!this.region){
      this.lighting=new ArenaLighting(this,this.f);
      this.lighting.direct.setDepth(6);this.lighting.flashes.forEach(s=>s.setDepth(6));this.lighting.overlay.setDepth(7);
      this.lighting.overlay.setPipeline('LightPipeline');
    }
    this.rollGhosts=Array.from({length:16},()=>this.add.sprite(0,0,'player_roll',0).setDepth(1.9).setVisible(false));
    this.sprites.forEach((s,i)=>s.setDepth(i===0?2:1));this.weapon.setDepth(3);this.effects.setDepth(4);this.bossStatus.setDepth(9.1);
    const audio=this.f.audio;
    const music=this.f.guardianId==='KingBoss'?{...audio.music,combat:audio.music.final_guardian}:audio.music;
    this.audio=new ArenaAudio(this,{...audio,music},this.bench);
    this.input.on('pointerdown',()=>this.audio.unlock());
    if(!this.bench){
      this.fpsLabel=this.add.text(0,0,'',{fontFamily:'monospace',fontSize:'11px',color:'#94ffd6',backgroundColor:'#09151e'}).setDepth(13);
      const click=(ev:Event)=>{
        const el=ev.target;
        if(!(el instanceof Element)||!el.closest('dialog button')||el.closest('.chronicle'))return;
        this.audio.unlock();
        const key=el.closest('button')!.textContent??'';
        const cue=/Compra/.test(key)?'vortex_trade':/Grava|millora/i.test(key)?'vortex_forge':/Restaura|Construeix/.test(key)?'vortex_project':
          /Parla|història/.test(key)?'dialogue':/Torna|Esc/.test(key)?'ui_back':'ui_confirm';
        this.audio.update(0,!!this.run?.fighting,[cue],false,this.theme());
      };
      document.addEventListener('click',click,true);
      this.events.once(Phaser.Scenes.Events.DESTROY,()=>document.removeEventListener('click',click,true));
      if(this.journey?.home?.intro)this.audio.unlock();
    }
    this.hud=new CombatHud(this,this.f,this.bench?undefined:()=>this.chooseKit(),this.bench?undefined:()=>this.bestiary(),this.bench?undefined:()=>this.explore(),this.region?.id===-1);
    if(!this.bench){
      this.input.mouse?.disableContextMenu();
      this.input.on('pointerdown',(pointer:Phaser.Input.Pointer,objects:Phaser.GameObjects.GameObject[])=>{
        if(this.choosing||this.arena.p.hp<=0||objects.length||pointer.button>2||pointer.button===1)return;
        const key=pointer.button===2?'attack2':'attack';
        this.combatInput.press('mouse:'+pointer.button,key);
      });
      const release=(pointer:Phaser.Input.Pointer)=>{
        if(!pointer.leftButtonDown())this.combatInput.release('mouse:0');
        if(!pointer.rightButtonDown())this.combatInput.release('mouse:2');
      };
      this.input.on('pointerup',release);
      this.input.on('pointerupoutside',release);
    }
    const map:Record<string,Action>={KeyX:'spring',KeyZ:'brace',KeyE:'skill1',KeyR:'skill2',KeyF:'heal',KeyA:'left',ArrowLeft:'left',KeyD:'right',ArrowRight:'right',KeyW:'jump',ArrowUp:'jump',Space:'jump',ShiftLeft:'dash',ShiftRight:'dash',KeyC:'dash',KeyJ:'attack',KeyK:'attack2',KeyS:'down',ArrowDown:'down'};
    this.input.keyboard?.on('keydown',(ev:KeyboardEvent)=>{
      if(privateLab&&ev.shiftKey&&ev.code==='F8'&&!ev.repeat&&!this.choosing){
        ev.preventDefault();this.choosing=true;this.resetCombatInput();
        // Always read the unmodified fixture so a new simulation applies a setting only once.
        void loadFixture().then(f=>openWorkbench(f,()=>this.resumeGame())).catch(()=>this.resumeGame());return;
      }
      if(this.choosing||(!this.bench&&this.arena.p.hp<=0)||ev.ctrlKey||ev.metaKey||ev.altKey||ev.repeat)return;
      this.audio.unlock();
      const code=this.bench?ev.code:translate(ev.code);
      if(!this.bench&&(code==='Escape'||code==='F2')){ev.preventDefault();this.pauseGame();return}
      if(this.run){
        if(this.field instanceof Hall&&['KeyP','KeyG','Enter'].includes(code)){
          const id=code==='KeyP'?'play':this.field.near()??'play';this.explore(id);return;
        }
        if(code==='KeyQ'){this.explore();return}
        if(code==='KeyG'||code==='Enter'){
          if(this.run.use()){
            if(this.run.weaponLoot.selected){
              this.choosing=true;this.resetCombatInput();
              swapWeapons(this.run,()=>this.resumeGame());
            }else if(this.run.pendingChest){
              this.choosing=true;this.resetCombatInput();
              chooseChestReward(this.run,()=>this.resumeGame());
            }else this.persist();
          }
          return;
        }
        if(code==='KeyX'&&this.run.use(-1))return;
        if(code==='KeyZ'&&this.run.use(1))return;
      }else if(!this.bench&&code==='KeyV'){this.explore();return}
      if(code==='Enter'||(this.bench&&code==='KeyR')){location.reload();return}
      if(this.bench)return;
      if(code==='KeyN'){this.bestiary();return}
      if(code==='KeyB'){this.chooseKit();return}
      const p=this.arena.p;
      if(!p.attack&&!this.journey?.home){
        const quick:Record<string,string>={Digit1:'espasa',Digit2:'llanca',Digit3:'arc'};
        const id=quick[code];
        if(id&&id!==p.kit[0]){
          if(p.kit[1]===id)p.kit[1]=p.kit[0];
          p.kit[0]=id;p.comboT=0;
          const mods=this.f.modifiers;
          if(mods?.gear){
            const previous=mods.gear;
            const legendary=new URLSearchParams(location.search).get('mode')==='legend';
            mods.gear=p.kit.map(id=>previous.find(item=>item.id===id)??{id,q:legendary?4:0,mods:[]});
          }
        }
      }
      const a=map[code];if(a){ev.preventDefault();this.combatInput.press(ev.code,a)}
    });
    this.input.keyboard?.on('keyup',(ev:KeyboardEvent)=>this.combatInput.release(ev.code));
    this.game.events.on(Phaser.Core.Events.BLUR,()=>{this.resetCombatInput()});
    this.game.events.on(Phaser.Core.Events.POST_RENDER,()=>{
      if(!this.armed||this.finished)return;
      if(this.bench)this.metrics.frame(this.frameDt,this.simCost,performance.now()-this.renderStart,this.arena.ticks);
      if(this.captureTick>0&&this.arena.ticks===this.captureTick){this.finished=true;window.vortexPreview!.captured=this.captureTick;return}
      if(this.bench&&this.arena.ticks>=this.f.script.length){
        this.finished=true;
        const p=this.arena.p;
        window.vortexPreview!.report={...this.metrics.report(),steady:this.metrics.report(61),ticks:this.arena.ticks,discardedMs:this.clock.discarded*1000,contacts:this.arena.contacts,damageDealt:this.arena.damageDealt,netDamage:this.arena.enemies.reduce((sum,e)=>sum+e.spec.hp-e.hp,0),trace:this.trace,playerHp:p.hp,attacks:p.attacks,rolls:p.rolls,jumps:p.jumps,renderer:'WebGL',sceneParity:false,lightMode:this.lighting.fullRate?'full':'optimized',lightRefreshes:this.lighting.refreshes,lightComposeMs:this.lighting.composeMs,liveTicks:this.arena.liveTicks,firstAttackInputTick:this.arena.firstAttackInput,firstAttackTick:this.arena.firstAttackTick,firstJumpTick:this.arena.firstJumpTick,firstDashTick:this.arena.firstDashTick,logicalAttackLatencyMs:this.arena.firstAttackTick===null||this.arena.firstAttackInput===null?null:(this.arena.firstAttackTick-this.arena.firstAttackInput)*1000/60,wallMs:this.metrics.frames.reduce((a,b)=>a+b,0)};
        if(offline||new URLSearchParams(location.search).has('report'))this.showReport(window.vortexPreview!.report);
      }
    });
    window.vortexPreview={ready:true,tick:0,renderer:'WebGL'};
    hideLoading(!this.bench&&!prefs.reduceMotion);
    document.getElementById('message')!.textContent='';
    if(this.bench){
      this.interrupted=document.hidden;
      this.game.events.on(Phaser.Core.Events.HIDDEN,()=>{this.interrupted=true});
    }
    this.last=performance.now();
    if(this.f.duel)this.lastEntry=this.f.duel.id;
    if(this.f.guardianId)this.lastEntry=this.f.guardianId;
    const entry=new URLSearchParams(location.search).get('bestiari');
    if(!this.bench&&entry!==null)this.bestiary(entry);
    if(session?.error)this.run!.say(session.error,6);
    if(this.journey?.home&&!this.journey.home.intro&&this.field instanceof Hall){
      this.choosing=true;prologue(this.journey.home,()=>{this.audio.unlock();this.resumeGame()});
    }
  }
  private resetCombatInput(){this.combatInput.clear();this.arena?.p.clearInputIntent()}
  private resumeGame(){this.persist();this.last=performance.now();this.choosing=false;this.resetCombatInput()}
  private pauseGame(tab='Pausa'){
    if(this.arena.p.hp<=0)return;
    this.choosing=true;this.resetCombatInput();
    const j=this.journey;
    this.persist();
    options({tab,arena:this.arena,run:this.run,update:()=>{this.audio.applyVolume();this.hud.bindings()},
      done:()=>this.resumeGame(),leave:j?.home&&!j.free&&this.run&&this.run.r.ascent===undefined&&this.field instanceof FieldView?()=>{
        j.fragments=this.run!.features.fragments;j.reset();this.depart(travelURL(location.href));
      }:undefined});
  }
  private explore(id='play'){
    if(this.bench||this.choosing||this.arena.p.hp<=0)return;
    if(!this.field){location.replace(travelURL(location.href,0));return}
    this.choosing=true;this.resetCombatInput();
    if(this.field instanceof Hall)this.field.openMap(()=>this.resumeGame(),id);
    else this.field.openMap(()=>this.resumeGame());
  }
  private lastEntry='';
  private bestiary(entry=this.lastEntry){
    if(this.bench||this.choosing||this.arena.p.hp<=0)return;
    this.choosing=true;
    this.resetCombatInput();
    openBestiary(this.f,entry,this.journey?.home?.defeated??freeBestiary(),selected=>{
      this.choosing=false;
      this.lastEntry=selected;
      this.last=performance.now();
      const url=new URL(location.href);
      if(url.searchParams.has('bestiari')){
        url.searchParams.delete('bestiari');
        history.replaceState(null,'',url);
      }
    });
  }
  private chooseKit(){
    if(this.bench||this.choosing||this.arena.p.hp<=0)return;
    if(this.journey?.home){
      if(this.field instanceof Hall)this.explore('forge');else this.pauseGame('Equipament');
      return;
    }
    this.choosing=true;
    this.resetCombatInput();
    openLoadout({...this.f,kit:this.arena.p.kit},(id,kit,skills,mode)=>{
      const url=new URL(location.href);
      url.searchParams.set('classe',id);
      url.searchParams.set('j',kit[0]);
      url.searchParams.set('k',kit[1]);
      url.searchParams.set('e',skills[0]);
      url.searchParams.set('r',skills[1]);
      if(mode==='base')url.searchParams.delete('mode');
      else url.searchParams.set('mode',mode);
      location.replace(url.href);
    },()=>{
      this.choosing=false;
      this.last=performance.now();
    });
  }
  private openAscent(stage:AscentStage,collapse=false){
    const g=this.run!,j=this.journey!,session=sessions.get(j);
    if(!session)return false;
    const region=finalAscentRegion(g.r,stage);
    const saved=ascentCheckpoint(g,stage,region.start);
    session.stage(j,saved,g);
    const onward=()=>this.depart(location.pathname+'?'+resumeQuery(saved).toString());
    if(collapse){
      this.hud.hide();
      if(this.field instanceof FieldView)this.field.hideInterface();
      const a=this.arena,p=a.p,king=a.director?.kind==='KingBoss'?a.director:undefined;
      const kingSprite=king?this.sprites[a.enemies.indexOf(king.e)+1]:undefined;
      const hero=this.sprites[0],field=this.field instanceof FieldView?this.field:undefined;
      this.effects.clear();this.signals.clear();this.previousBoss?.setVisible(false);
      // Do not carry frozen enemies, warning icons or spent combat VFX into
      // the shot of the King and the exit.
      for(const [i,e] of a.enemies.entries()){
        if(e!==king?.e)this.sprites[i+1]?.setVisible(false);
        this.warnings[i]?.setVisible(false);this.shadows[i]?.setVisible(false);
      }
      const floor=g.r.kingPassage?.floor??(p.y+p.h);
      const hand=(pose:{study:number;reach:number;recoil:number})=>{
        if(!king||!kingSprite||!this.bossCels)return;
        const frame=sampleGuardian(king,this.flow,!prefs.reduceMotion),cel=this.bossCels.frame(king,frame.pose,prefs.reduceMotion,true,pose);
        if(!cel)return;
        const fy=king.floor-cel.edge,[hx,hy]=cel.sockets.hand;
        this.drawActor(kingSprite,cel.pose,king.e.cx,fy,cel.face,true);
        return {x:king.e.cx+hx*cel.face,y:fy+hy};
      };
      playFinalCollapse(this,{x:p.cx,floor},onward,prefs.reduceMotion,hero,
        king?{x:king.e.cx,y:king.floor-38}:undefined,this.weapon,hand,
        field?()=>{field.draw(p.cx,floor,32,true);field.hideInterface()}:undefined,
        (air,down,grounded)=>this.drawActor(hero,grounded?playerPose(this.f,p):playerFallCutPose(this.f,air,down),hero.x,hero.y,p.face,true));

    }else onward();
    return true;
  }
  private retryAscent(){
    const g=this.run!,j=this.journey!,session=sessions.get(j);
    if(!session)return false;
    const state=snapshot(j,g,this.field instanceof FieldView?this.field.map:undefined);
    // Retrying starts this chapter's checkpoint, retaining actual drops
    // and defeats; earned brases and items cannot be farmed by dying.
    if(!state.run)return false;
    state.run.hp=Math.max(1,state.maxHp*.55);
    state.run.flasks=Math.min(state.run.maxFlasks,Math.max(1,g.arena.p.flasks));
    session.stage(j,state,g);
    this.depart(location.pathname+'?'+resumeQuery(state).toString());
    return true;
  }
  private returnAfterDeath(){
    const j=this.journey;
    if(j?.free){location.assign(location.pathname);return}
    if(j?.home&&this.run){
      j.home.defeats++;
      if(this.run.r.ascent!==undefined&&this.retryAscent())return;
      j.fragments=this.run.features.fragments;
      j.reset();
      this.depart(travelURL(location.href));
    }else{
      // Do not open or modify an existing campaign when dying in free play.
      location.assign(privateLab?location.pathname+'?'+new URLSearchParams(location.search):'?santuari=visita');
    }
  }
  private showReport(report:unknown){
    const r=report as {fps:number|null;steady:{fps:number|null;p95:number|null};stalls50:number};
    const gl=(this.game.renderer as Phaser.Renderer.WebGL.WebGLRenderer).gl;
    const debug=gl.getExtension('WEBGL_debug_renderer_info');
    const renderer:string=debug?gl.getParameter(debug.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER);
    const software=/swiftshader|llvmpipe|softpipe|software rasterizer|microsoft basic render/i.test(renderer);
    const environment={
      revision:offline?.revision,reference:this.f.revision,seed:this.f.seed,
      canvas:[this.game.canvas.width,this.game.canvas.height],devicePixelRatio:window.devicePixelRatio,
      renderer,softwareDetected:software,interrupted:this.interrupted,audio:'muted'
    };
    const panel=document.createElement('section');panel.style.cssText='position:fixed;right:16px;bottom:16px;max-width:320px;padding:16px;background:#101620;color:#f4dfb1;border:1px solid #aa956e;z-index:10;font:14px system-ui';
    const text=document.createElement('p');text.textContent=`Prova completada · ${r.fps?.toFixed(1)??'—'} FPS totals · ${r.steady.fps?.toFixed(1)??'—'} FPS després del primer segon de simulació. ${r.stalls50} intervals >50 ms.`;panel.append(text);
    const info=document.createElement('p');
    info.textContent=this.interrupted?'La pestanya ha quedat oculta. Recarrega la pàgina i mantén-la visible durant la prova.':
      software?'S’ha detectat renderització per programari.':renderer;
    panel.append(info);
    const button=document.createElement('button');button.textContent='Descarrega informe JSON';button.onclick=()=>{const url=URL.createObjectURL(new Blob([JSON.stringify({report,environment},null,2)],{type:'application/json'}));const link=document.createElement('a');link.href=url;link.download='vortex-benchmark.json';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000)};panel.append(button);document.body.append(panel);
  }
  private drawActor(s:Phaser.GameObjects.Sprite,pose:Pose,x:number,y:number,face:number,visible=true){
    if(s.visible!==visible)s.setVisible(visible);
    if(!visible)return;
    const key=[pose.sheet,pose.index,pose.scale,pose.scaleY,face,...pose.anchor].join(':');
    if(this.poses.get(s)!==key){s.setTexture(pose.sheet,pose.index).setScale(pose.scale,pose.scaleY??pose.scale).setFlipX(face<0).setOrigin(face<0?1-pose.anchor[0]:pose.anchor[0],pose.anchor[1]);this.poses.set(s,key)}
    s.setPosition(x,y);
  }
  private inputForTick():Input{
    if(!this.bench)return this.combatInput.read();
    const held=new Set(this.f.script[this.arena.ticks]??[]);const pressed=new Set([...held].filter(a=>!this.previous.has(a)));this.previous=held;return{held,pressed}
  }
  private labParams?:URLSearchParams;
  update(){
    if(!this.arena||this.finished||this.choosing)return;
    const now=performance.now();this.frameDt=now-this.last;this.last=now;const start=performance.now();
    if(privateLab){
      const q=this.labParams??=new URLSearchParams(location.search);
      if(q.get('labGod')==='1')this.arena.p.invuln=2;
      if(q.get('labReady')==='1')this.arena.skills.cooldowns.fill(0);
    }
    const interp=this.clock.advance(this.frameDt,()=>{if((!this.bench||this.arena.ticks<this.f.script.length)&&(!this.captureTick||this.arena.ticks<this.captureTick)){const input=this.inputForTick();
      if(this.run){
        const previous=this.arena.director;
        const reward=this.run.secretReward,offering=this.run.secretOffering,wall=this.run.wallHits,uses=this.journey?.blackSunAmmo;
        const guardian=this.run.active?.kind==='boss'?this.run.encounter:-1;
        this.run.step(DT,input);
        if(this.run.secretReward!==reward||this.run.secretOffering!==offering||this.run.wallHits!==wall||
          guardian>=0&&this.run.cleared.has(guardian)||
          this.journey?.blackSunAmmo!==undefined&&this.journey.blackSunAmmo<(uses??2))this.persist();
        if(this.arena.director!==previous){
          this.flow=new GuardianFlow();this.bossFrame=undefined;
          if(this.arena.director?.major&&!this.previousBoss)this.previousBoss=this.add.sprite(0,0,'player_idle',0).setDepth(.95).setVisible(false);
          if(this.f.guardianId==='KingBoss'&&!this.monument){
            const boss=this.arena.director!.e;
            this.monument=this.add.image(boss.cx,this.f.floor,'motion/monument_1').setOrigin(.5,1).setDepth(.5);
          }
        }
      }else this.arena.step(DT,input);
      if(this.arena.director)this.bossFrame=sampleGuardian(this.arena.director,this.flow,!this.bench&&!prefs.reduceMotion);
      if(this.bench){const a=this.arena,o=a.ogre,e=o.e,pose=enemyPose(this.f,e,o),p=a.p,player=playerPose(this.f,p);this.trace.push({tick:a.ticks,x:a.p.x,y:a.p.y,hp:a.p.hp,shownHp:a.p.shownHp,enemyPoses:a.enemies.flatMap((actor,j)=>{if(actor===e)return [];const pose=enemyPose(this.f,actor),opacity=enemyAlpha(this.f,actor);return [{actor:j,kind:actor.spec.sheet,pose:opacity===0?null:{sheet:pose.sheet,index:pose.index,face:enemyFacing(actor,pose),alpha:Math.round(255*opacity)},visual:{time:actor.time,state:actor.state,vx:actor.vx,vy:actor.vy,face:actor.face,hp:actor.hp,age:actor.age,timer:actor.timer,walkPhase:actor.walkPhase,hurtUntil:actor.hurtUntil,shotAt:Number.isFinite(actor.shotAt)?actor.shotAt:null}}]}),playerPose:{sheet:player.sheet,index:player.index,face:p.face},playerVisual:{ground:p.ground,vx:p.vx,vy:p.vy,anim:p.time,roll:p.roll,stun:p.stun,hurt:p.visual.hurt,jump:p.visual.jump,land:p.visual.land,stride:p.visual.stride,transition:p.visual.transition,attack:p.attack?{id:p.attack.weapon.id,t:p.attack.t,combo:p.attack.combo}:null},bossPose:e.dead?null:{sheet:pose.sheet,index:pose.index,face:enemyFacing(e,pose)},bossVisual:{time:e.time,tele:o.tele,swing:o.swing,actionAge:Number.isFinite(o.actionAt)?o.time-o.actionAt:100+e.time,stateAge:e.visualStateAt===null?e.age:Math.max(0,e.time-e.visualStateAt)},enemyHp:a.enemies.map(e=>e.hp),contacts:a.contacts,grossDamage:a.damageDealt,actors:a.enemies.map(e=>({kind:e.spec.sheet,x:e.x,y:e.y,vx:e.vx,vy:e.vy,state:e.state,hp:e.hp}))})}}});
    const alpha=this.captureTick===this.arena.ticks?1:interp;
    this.simCost=performance.now()-start;this.renderStart=performance.now();this.armed=true;
    const p=this.arena.p,xy=(o:{x:number;y:number;prevX:number;prevY:number;w:number;h:number})=>[o.prevX+(o.x-o.prevX)*alpha+o.w/2,o.prevY+(o.y-o.prevY)*alpha+o.h+1] as const;
    const animated=!this.bench&&!prefs.reduceMotion,sub=animated?alpha:1;
    const pose=playerPose(this.f,p,undefined,!this.bench,this.airStepArt,sub),pos=xy(p);
    this.field?.draw(...pos,this.frameDt);
    const left=this.field?.left??0,top=this.field?.top??0;
    const swing=!this.bench&&p.hp>0&&p.stun<=0&&p.visual.hurt<=0&&p.roll<=0&&p.attack;
    const seconds=this.frameDt/1000;
    const stance=this.attackFlow.sample(swing||null,seconds,!animated||p.hp<=0||p.roll>0||p.stun>0||p.visual.hurt>0,p.ground);
    const clearPlayerMotion=!animated||p.hp<=0||p.stun>0||p.visual.hurt>0;
    const freePlayerMotion=!clearPlayerMotion&&p.roll<=0&&!p.attack&&p.healT<=0&&!p.slam&&p.slamRecovery<=0&&p.throwT<=0;
    const playerMotion=this.playerLocomotion.sample({
      kind:'player',active:freePlayerMotion,ground:p.ground,face:p.face,vx:p.vx,vy:p.vy,
      hitWall:p.hitWall,landing:p.visual.land/p.visual.landDuration
    },seconds,clearPlayerMotion);
    const feet=pos[1]+(p.ground?stance.drop:0)+playerMotion.lift;
    const playerAngle=stance.angle+playerMotion.angle,hero=this.sprites[0];
    this.drawActor(hero,pose,pos[0],feet,p.face);
    hero.setAngle(playerAngle);
    const heroScaleY=(pose.scaleY??pose.scale)*playerMotion.sy;
    if(hero.scaleY!==heroScaleY)hero.setScale(pose.scale,heroScaleY);
    const geo=this.f.geometry.player;
    for(let i=0;i<this.rollGhosts.length;i++){
      const ghost=p.visual.ghosts[i],sprite=this.rollGhosts[i];
      if(!ghost||(!this.bench&&prefs.reduceMotion)){sprite.setVisible(false);continue}
      this.drawActor(sprite,{sheet:'player_roll',index:ghost.index,anchor:[geo.x/128,geo.y/128],scale:Math.max(1,Math.floor(128*this.f.player.artHeight/geo.height))/128},ghost.x,ghost.y,ghost.face);
      sprite.setAlpha(rollGhostAlpha(ghost.life));
    }
    // Attach the original weapon cell to the authored hand position.
    const {id,art,grip:restingGrip,drawn}=weaponFrame(this.f,p,pose,pos[0],feet,animated,!this.bench);
    const grip=restingGrip?portraitGrip(restingGrip,pos[0],feet,playerAngle,playerMotion.sy):null;
    this.weapon.setVisible(grip!==null);
    if(grip){
      const item=this.f.modifiers?.gear?.[p.lastSlot];
      const finish=finishOf(item?.id===id?item:undefined);
      const key=id+':'+Number(drawn)+':'+p.face+':'+finish.tint;
      if(key!==this.weaponKey){
        this.weaponKey=key;
        const suffix=id+(drawn?'_drawn':'');
        const origin=this.bench?art.grip:undefined;
        const pivot=origin?[(p.face<0&&art.fixed?64-origin[0]:origin[0])/64,(p.face<0&&!art.fixed?64-origin[1]:origin[1])/64] as const:heldWeaponOrigin(id,art,p.face);
        this.weapon.setTexture((!this.bench&&starterHeldArt(id,drawn)?'held_':'weapon_')+suffix).setOrigin(...pivot)
          .setFlip(p.face<0&&art.fixed,p.face<0&&!art.fixed).setTint(finish.tint);
      }
      const angle=this.attackFlow.orient(id+':'+p.face,grip.angle-playerAngle,seconds,!animated);
      this.weapon.setAngle(angle+playerAngle).setPosition(grip.x,grip.y);
    }else this.attackFlow.hide();
    for(let i=0;i<this.torches.length;i++){const t=this.f.torches[i],s=this.torches[i],frame=(Math.floor((this.f.initialTime+this.arena.ticks/60)*8)+t.phase)%4;if(s.frame.name!==String(frame))s.setFrame(frame)}
    this.effects.clear();
    this.signals.clear();
    // Slime children join after collision resolution. Allocate a sprite once
    // per child, in the same order used for poses, shadows and warnings.
    for(let i=this.warnings.length;i<this.arena.enemies.length;i++){
      const e=this.arena.enemies[i];
      this.warnings.push(this.add.image(0,0,'warning-direct').setDepth(6).setBlendMode(Phaser.BlendModes.ADD).setVisible(false));
      this.shadows.push(this.add.ellipse(0,0,Math.floor(e.w*1.15/4)*4||8,8,ink,.55));
      this.sprites.push(this.add.sprite(0,0,'player_idle',0).setDepth(1));
    }
    const platforms=this.arena.bossPlatforms;
    if(platforms){
      this.bossArchitecture??=this.add.graphics().setDepth(.94);
      drawBossPlatforms(this.bossArchitecture.clear(),this.effects,platforms,this.theme(),prefs.reduceMotion);
    }else this.bossArchitecture?.clear();
    const ogre=this.arena.guardian,director=this.arena.director;
    const campaignCue=this.run?.active&&!this.bench&&!platforms?.strike&&director
      ?campaignGuardianCue(director):undefined;
    this.spiderContrast?.clear();
    this.enemyCels?.beginFrame();
    for(let i=this.arena.enemies.length;i<this.warnings.length;i++){
      this.sprites[i+1].setVisible(false);this.shadows[i].setVisible(false);this.warnings[i].setVisible(false);
    }
    for(let i=0;i<this.arena.enemies.length;i++){
      const e=this.arena.enemies[i],pos=xy(e);
      if(this.field&&(pos[0]<left-160||pos[0]>left+800||pos[1]<top-90||pos[1]>top+600)){
        this.sprites[i+1].setVisible(false);this.shadows[i].setVisible(false);this.warnings[i].setVisible(false);
        if(e===director?.e)this.previousBoss?.setVisible(false);
        this.enemyLocomotion.delete(e);
        this.enemyJumps.delete(e);
        this.rushes.delete(e);
        continue;
      }
      const frame=director?.e===e?this.bossFrame:undefined;
      const holdCorpse=!!this.run?.r.kingPassage&&director?.e===e&&director.kind==='KingBoss'&&e.dead;
      const cel=frame&&director?.major?this.bossCels?.frame(director,frame.pose,prefs.reduceMotion,holdCorpse):undefined;
      const cadence=animated&&!frame&&e!==ogre?.e&&!e.spec.boss?this.enemyCadence:undefined;
      let pose=cel?.pose??frame?.pose??enemyPose(this.f,e,e===ogre?.e?ogre:undefined,sub,cadence,animated);
      const shadow=this.shadows[i];
      if(this.bench||prefs.reduceMotion)shadow.setPosition(pos[0],pos[1]-1)
        .setAlpha(1).setScale(1).setVisible(!e.flying&&!e.dead&&(this.bench||e.ground));
      else{
        const projected=!e.flying&&!e.dead?groundShadow(this.arena.tiles,pos[0],pos[1],e.ground,platforms?.live):undefined;
        shadow.setVisible(!!projected);
        if(projected)shadow.setPosition(pos[0],projected.y).setAlpha(projected.alpha).setScale(projected.scale);
      }
      const opacity=cel?Number(cel.visible):frame?.alpha??enemyAlpha(this.f,e);
      if(holdCorpse&&e.age>.65)this.effects.fillStyle(0x23151b,.50).fillEllipse(pos[0],director.floor-2,e.w*1.35,8);
      const bottom=e.spec.sheet==='king'?pos[1]-e.h/2-1:
        e.spec.sheet==='dragon'&&e.dead?pos[1]-1:pos[1];
      const guardian=director?.e===e?director:ogre?.e===e?ogre:undefined;
      const motion:BossBodyInput|undefined=guardian&&!this.bench?{
        sheet:e.spec.sheet,time:guardian.time,face:frame?.face??e.face,vx:e.vx,vy:e.vy,
        ground:e.ground,flying:e.flying,dead:e.dead,tele:guardian.tele,tell:guardian.tell,swing:guardian.swing,
        action:guardian.action,cell:pose.index,motion:guardian===director?director?.motion:undefined,
        recoverUntil:guardian===director?director?.recoverUntil:undefined,phaseChange:guardian===director?director?.phaseChange:undefined
      }:undefined;
      const body=motion?bossBody(motion,prefs.reduceMotion):undefined;
      let face=cel?.face??frame?.face??enemyFacing(e,pose);
      if(guardian&&motion&&!cel&&!animated){
        const tick=bossTick(e.dead?e.time:guardian.time);
        const held=this.bossHeld.get(e);
        if(held?.tick===tick){pose=held.pose;face=held.face}
        else this.bossHeld.set(e,{tick,pose,face});
      }
      const pounce=motion&&director?.e===e&&director.kind==='SpiderQueen'?spiderPounce({
        time:director.time,tele:director.tele,tell:director.tell,vy:e.vy,ground:e.ground,
        contactAt:director.pounceContactAt,dead:e.dead,active:director.action==='pounce'&&!!director.script
      },prefs.reduceMotion):undefined;
      if(pounce&&pounce.darkness>.02){
        this.spiderContrast??=this.add.graphics().setDepth(.85);
        pounceContrast(this.spiderContrast,pos[0],bottom,e.w,e.h,pounce.darkness);
      }
      if(pounce&&!this.spiderCels){
        this.spiderCels=new SpiderPounceCels(this.textures);
        this.events.once(Phaser.Scenes.Events.DESTROY,()=>this.spiderCels?.destroy());
      }
      const spider=pounce&&this.spiderCels?.frame(pose,pounce,guardian!.time,
        pounce.landing?3:pounce.ground?1:2);
      if(spider)pose=spider.pose;
      let inbetween;
      if(animated&&guardian&&!cel&&!spider&&opacity>0){
        const family=guardFamily(guardian===director?director.kind:'CapitaBoss');
        if(family){
          const prior=this.guardianTouch.get(e);
          const valid=!!prior&&guardian.time-prior.time<.14;
          const landing=valid&&e.ground&&!prior.ground&&prior.vy>75?guardian.time:valid?prior.landing:-Infinity;
          this.guardianTouch.set(e,{time:guardian.time,ground:e.ground,vy:e.vy,landing});
          const air=!e.dead?guardianAirPose(e.ground,e.flying,e.vy,guardian.tele,guardian.tell,guardian.action,guardian.time-landing):undefined;
          const acting=!e.dead&&(guardian.script||guardian.swing>0)
            ?guardianArticulation(family,guardian.action,guardian.tele,guardian.tell,guardian.time-guardian.actionAt):undefined;
          if((air||acting||pose.between!==undefined)&&!this.guardianCels){
            this.guardianCels=new GuardianInbetweenCels(this.textures);
            this.events.once(Phaser.Scenes.Events.DESTROY,()=>this.guardianCels?.destroy());
          }
          inbetween=this.guardianCels?.frame(pose,family,air,acting,e.ground);
          if(inbetween)pose=inbetween.pose;
        }
      }
      if(guardian&&motion){
        const family=guardFamily(guardian===director?director.kind:'CapitaBoss');
        let presence=this.guardianPresence.get(e);
        if(!presence){presence=new GuardianPresence();this.guardianPresence.set(e,presence)}
        const alpha=guardian===director?director.alpha/255:1;
        const locked=prefs.reduceMotion||e.dead||!!cel?.release;
        if(family){
          const detail=presence.sample({family,time:guardian.time,face,vx:e.vx,vy:e.vy,
            ground:e.ground,tele:guardian.tele,alpha,dead:e.dead,phaseChange:!!motion.phaseChange,
            x:e.cx,y:e.y+e.h,locked,specialPounce:!!pounce&&director?.action==='pounce'});
          if(!locked&&!e.dead)drawGuardianPresence(this.effects,detail,family,pos[0],pos[1],e.w,e.h,frame?.phase??guardian.phase(),opacity);
        }
      }
      if(frame&&director){
        if(this.previousBoss){
          const layer=cel?undefined:frame.previous;
          this.previousBoss.setVisible(!!layer);
          if(layer){
            this.drawActor(this.previousBoss,layer.pose,pos[0],bottom,frame.face);
            this.previousBoss.setAngle(0);
            this.previousBoss.setAlpha(layer.alpha);
          }
        }
        if(this.monument){
          const key='motion/monument_'+frame.phase;
          if(this.monument.texture.key!==key)this.monument.setTexture(key);
          this.monument.setVisible(!e.dead);
        }
        guardianEffects(this.effects,director,frame,this.bench);
      }
      const tell=this.bench||guardian||e.stun>0?null:attackTell(e);
      let loco;
      if(!guardian&&!this.bench){
        let flow=this.enemyLocomotion.get(e);
        if(!flow){flow=new EnemyTransition();this.enemyLocomotion.set(e,flow)}
        const walking=pose.sheet.endsWith('_walk')&&!e.passive;
        const cycle=presentCycle(e.flying?e.flightPhaseBefore:e.walkPhaseBefore,e.flying?e.flightPhase:e.walkPhase,sub);
        loco=flow.sample({sheet:e.spec.sheet,face,vx:e.vx,vy:e.vy,ground:e.ground,flying:e.flying,
          walking,cycle,wall:e.hitWall,settled:!tell&&!walking,
          attack:enemyPerformance(tell,e.ground,prefs.reduceMotion)},seconds,
          !animated||e.dead||e.stun>0||pose.sheet.endsWith('_hurt')||
          e.state==='appear'||e.state==='fade'||e.state==='bones'||e.state==='hang'&&!tell);
      }
      const rushing=!this.bench&&opacity>0&&rushKind({sheet:e.spec.sheet,action:guardian?.action,
        state:e.state,ground:e.ground,flying:e.flying,dead:e.dead,vx:e.vx,face:e.face,tele:guardian?.tele,stun:e.stun});
      let rushPose:Pose|undefined;
      const steps=this.f.clips[e.spec.sheet]?.walk??0;
      if(rushing&&steps>1&&Math.abs(e.x-e.prevX)>.01){
        let gait=this.rushes.get(e);
        if(!gait){gait=new RushGait();this.rushes.set(e,gait)}
        const step=gait.sample(rushing,e.face,pos[0],e.h,steps);
        const stride=enemyRushStep(this.f,e,step.index);
        if(stride){
          if(!this.rushCels){
            this.rushCels=new RushCels(this.textures);
            this.events.once(Phaser.Scenes.Events.DESTROY,()=>this.rushCels?.destroy());
          }
          rushPose=this.rushCels.frame({...stride,scale:pose.scale,scaleY:pose.scaleY},rushing);
          const contact=(step.phase*2)%1;
          if(animated&&rushPose&&contact<.29){
            const q=contact/.29;
            this.effects.fillStyle(0xc8ae8a,.25*(1-q)).fillEllipse(
              pos[0]-e.face*(9+14*q),bottom-2-3*q,10+12*q,3+q*2);
          }
        }
      }else this.rushes.delete(e);
      // Guardian translation now comes exclusively from simulation. The
      // inked poses and joint meshes carry the motion, never the whole sprite.
      const angle=guardian||rushPose?0:loco?.angle??0,drawX=pos[0]+(guardian||rushPose?0:loco?.x??0);
      const planted=cel??spider;
      const edge=planted?.edge??0;
      const bodyY=bottom+(guardian?0:loco?.y??0);
      const artY=planted?bossContactY(bodyY,spider&&e.ground?bottom:this.f.floor,edge,e.ground):
        bodyY-(e.ground&&inbetween?inbetween.edge-inbetween.nativeEdge:
          e.ground?Math.abs(Math.sin(angle*Math.PI/180))*e.w*.24:0);
      const deathFall=cel&&e.dead&&!e.ground?Math.min(1,e.age/.625)**2:0;
      const drawY=rushPose?bottom:deathFall&&cel?artY+(bossContactY(bottom,this.f.floor,edge,true)-artY)*deathFall:artY;
      let drawnPose=rushPose??pose;
      if(!rushPose&&!guardian&&!e.spec.boss&&!this.bench){
        let jumpFlow=this.enemyJumps.get(e);
        if(!jumpFlow){jumpFlow=new EnemyJumpFlow();this.enemyJumps.set(e,jumpFlow)}
        const jump=jumpFlow.sample({sheet:e.spec.sheet,ground:e.ground,flying:e.flying,vy:e.vy,state:e.state,
          pursuit:e.pursuit.motion,split:e.spec.split,age:e.age,stun:e.stun},seconds,!animated);
        if(cadence&&opacity>0){
          const traversal=jump&&(e.state==='idle'||e.state==='chase')&&(e.spec.sheet!=='spider'||!e.ground);
          const source=traversal?enemyTraversalPose(this.f,e,jump.cel)??pose:pose;
          drawnPose=this.enemyCels?.frame(source,cadence,jump)??pose;
        }
      }
      this.drawActor(this.sprites[i+1],drawnPose,drawX,drawY,face,opacity>0);
      this.sprites[i+1].setAngle(angle);
      if(!guardian&&!this.bench&&opacity>0){
        const sprite=this.sprites[i+1],sx=pose.scale*(rushPose?1:loco?.sx??1),sy=(pose.scaleY??pose.scale)*(rushPose?1:loco?.sy??1);
        // drawActor caches its sprite pose. Set an absolute scale rather than
        // multiplying the existing one, including on exit from a tell.
        if(sprite.scaleX!==sx||sprite.scaleY!==sy)sprite.setScale(sx,sy);
        if(tell&&opacity>.35)
          drawEnemyPerformance(this.effects,tell,{x:drawX,feet:drawY,width:e.w,height:e.h,ground:e.ground},prefs.reduceMotion);
      }
      if(cel&&director&&!e.dead)
        bossContactEffects(this.effects,director,cel.sockets,drawX,drawY,face,prefs.reduceMotion,angle);
      if(body&&guardian&&!e.dead&&!prefs.reduceMotion)
        bossMotionEffects(this.effects,body,guardian,drawX,pos[1],frame?.phase??guardian.phase());
      this.sprites[i+1].setAlpha(opacity);

      const warning=this.bench&&!e.dead&&!e.spec.boss&&!prefs.reduceMotion&&e.state==='windup'&&Math.floor(e.time*16)%2===0;
      this.warnings[i].setVisible(warning);
      if(warning)this.warnings[i].setPosition(pos[0],pos[1]-e.h-31);
      const tint=e.spec.neutral&&!this.bench?(e.dead?e.spec.tint:e.passive?0xb5e3d4:0xf9aa76):e.spec.tint;
      if(tint&&this.sprites[i+1].tintTopLeft!==tint)this.sprites[i+1].setTint(tint);
      if(!tint&&this.field&&this.sprites[i+1].isTinted)this.sprites[i+1].clearTint();
      if(e.dead)continue;
      if(!this.bench&&e.spec.neutral){
        // A mint outline reads as neutral. A rust-filled crest indicates
        // hostility; the actual per-attack warning remains unchanged.
        const x=Math.round(pos[0]),y=Math.round(bottom-e.h-24),color=e.passive?0x83dbc1:0xef9f66;
        this.effects.fillStyle(0x18202a,.94).fillTriangle(x,y-6,x-6,y,x+6,y)
          .fillTriangle(x,y+6,x-6,y,x+6,y)
          .lineStyle(1,color).lineBetween(x,y-5,x+5,y).lineBetween(x+5,y,x,y+5)
          .lineBetween(x,y+5,x-5,y).lineBetween(x-5,y,x,y-5);
        if(!e.passive)this.effects.fillStyle(color).fillRect(x-1,y-2,3,5);
        if(e.angerTell>0)this.effects.lineStyle(1,color,.38+.39*e.angerTell/.9)
          .strokeEllipse(x,bottom-1,Math.min(140,e.w+100*(1-e.angerTell/.9)),10);
      }
      const winding=guardian?guardian.tele>0||guardian.special.warning>0||guardian.special.chain>0:
        tell?.phase==='prepare'&&tell.kind!=='heal'&&e.stun<=0;
      const dedicatedCue=(ogre?.e===e&&!!ogre.pace&&!!this.run?.active)||
        (director?.e===e&&(!!campaignCue||director.action==='demolition'&&!!director.script))||guardian&&platforms?.strike?.phase==='tell';
      if(!this.bench&&winding&&!dedicatedCue)drawAttackSignal(this.signals,pos[0],guardian&&this.field?Math.max(top+47,bottom-e.h-9):bottom-e.h-9);
      if(!e.spec.boss){
        const cat=e.spec.category??'normal';
        if(e.hp<e.maxHp||cat==='gran'){
          const bw=Math.max(32,e.w),bh=cat==='gran'?6:4,bx=pos[0]-bw/2,by=e.y-10;
          const colors:Record<string,number>={normal:0xdc4646,gran:0xe86e3c,dist:0xf0af3c,volador:0xe664af};
          this.effects.fillStyle(0x18080c).fillRect(bx-1,by-1,bw+2,bh+2).fillStyle(colors[cat]??colors.normal).fillRect(bx,by,bw*Math.max(0,e.hp/e.maxHp),bh);
        }
        if(this.bench&&warning)this.effects.fillStyle(0xffe646).fillRect(pos[0]-2,pos[1]-e.h-39,4,12).fillRect(pos[0]-2,pos[1]-e.h-24,4,4);
        if(this.bench&&e.state==='windup'&&e.stun<=0){
          const x=Math.round(pos[0]),y=Math.round(e.y-11),c=0xdfdba8,frac=Math.max(0,Math.min(1,e.age/Math.max(.01,e.age+e.timer)));
          const points=[new Phaser.Math.Vector2(x,y-6),new Phaser.Math.Vector2(x+6,y),new Phaser.Math.Vector2(x,y+6),new Phaser.Math.Vector2(x-6,y)];
          this.effects.fillStyle(0x18171f).fillPoints(points,true).lineStyle(1,c).strokePoints(points,true).fillStyle(c).fillRect(x-7,y+8,Math.max(1,Math.floor(14*frac)),2);
        }
      }
    }
    if(this.run?.active&&ogre?.pace){
      if(!platforms?.strike)drawOgreBrace(this.effects,ogre,ogre.e.cx,ogre.e.y+ogre.e.h);
      drawOgreCross(this.effects,ogre);
    }
    const boss=ogre??director;
    if(boss){
      const special=boss.special,active=special.phase===boss.phase();
      const ogreCue=!!this.run?.active&&!!ogre?.pace&&!platforms?.strike;
      const centered=!!(campaignCue||ogreCue);
      let status='',progress:number|null=null,color=director?.special.color??0xd79e67;
      if(!boss.e.dead&&platforms?.strike?.phase==='tell'){
        status=platforms.profile.name;progress=platforms.progress;color=platforms.profile.color;
      }else if(!boss.e.dead&&ogreCue&&ogre){
        if(active&&special.warning>0){
          status='Ressonància del gegant';progress=special.warning/(ogreCross.warning+(ogre.pace?.warning??0));
        }else if(ogre.exposed!==undefined||!ogre.readableDuel&&ogre.e.state==='dizzy'){
          status='Ogre exposat';progress=ogre.exposed??null;color=0xaacfb7;
        }else if(ogre.tele>0&&ogre.action){
          status=ogre.action==='swipe'&&!ogre.distinct?'Cop d’escombrada':ogreAttackNames[ogre.action];progress=ogre.tele/Math.max(ogre.tele,ogre.tell);
        }
      }else if(campaignCue){
        ({status,progress,color}=campaignCue);
      }else if(!boss.e.dead&&this.bench){
        if(director&&director.phaseChange>0){status='Canvi de fase';progress=director.phaseChange/.95}
        else if(active&&special.warning>0){status=director?.special.label??'Resplendor del gegant';progress=special.warning/(director?.special.tell??1.10)}
        else if(active&&special.chain>0)status='Segona pulsació';
        else if(active&&special.rest>0){status='Recuperació';progress=special.rest/1.5;color=0x8fcfa8}
        else if(boss.tele>0){status='Preparació';progress=boss.tele/Math.max(boss.tele,boss.tell)}
        else if(!boss.script&&boss.history.length&&boss.idle>0){status='Recuperació';color=0x8fcfa8}
      }
      // Solo fights have a dedicated warning area next to the phase bar.
      // Keep damage numbers and the silhouettes clear even for flying bosses.
      const solo=!!this.f.guardianId;
      const sy=platforms?.strike?.phase==='tell'?top+105:centered?top+76:solo?top+42:Math.round(boss.e.y-36);
      const visible=!!status&&(solo||(sy>=0&&sy<this.f.height&&boss.e.cx>=0&&boss.e.cx<this.f.width));
      this.statusPlate.clear();this.bossStatus.setVisible(visible);
      if(visible){
        if(this.bossStatus.text!==status)this.bossStatus.setText(status);
        const textColor='#'+color.toString(16).padStart(6,'0');
        if(this.bossStatus.style.color!==textColor)this.bossStatus.setColor(textColor);
        const w=Math.max(90,Math.ceil(this.bossStatus.width)+16);
        const x=platforms?.strike?.phase==='tell'||centered?left+this.f.width/2:solo?left+this.f.width-95:Math.max(w/2+2,Math.min(this.f.width-w/2-2,Math.round(boss.e.cx)));
        this.statusPlate.fillStyle(0x131820).fillRoundedRect(x-w/2,sy,w,22,3).lineStyle(1,color).strokeRoundedRect(x-w/2,sy,w,22,3);
        if(progress!==null)this.statusPlate.fillStyle(color).fillRect(x-w/2+3,sy+18,Math.max(1,Math.round((w-6)*Math.max(0,Math.min(1,progress)))),2);
        this.bossStatus.setPosition(x,sy+2);
      }
    }
    for(let i=0;i<this.combatLabels.length;i++){
      const label=this.arena.labels[i],node=this.combatLabels[i];node.setVisible(!!label);
      if(label){if(node.text!==label.text)node.setText(label.text);if(node.style.color!==label.color)node.setColor(label.color);node.setPosition(label.x,label.y)}
    }
    if(this.bench&&ogre&&!ogre.e.dead&&ogre.special.warning>0){
      for(const x of ogre.special.zones){const y=this.f.floor;this.effects.lineStyle(1,0xd79e67).strokeRect(x-34,y-92,68,92).lineBetween(x-34,y-2,x+34,y-2).lineBetween(x-34,y-18,x,y-6).lineBetween(x,y-6,x+34,y-18).fillStyle(0xd79e67).fillRect(x-34,y-97,68*ogre.special.warning/1.10,2)}
    }
    for(const h of this.arena.hazards)if(prefs.reduceMotion||director?.kind!=='DragonBoss'||!h.visual?.startsWith('claw-'))hazardEffect(this.effects,h,this.bench,prefs.reduceMotion);
    for(const s of this.arena.shots)if(s.active){
      if(s.kind==='wave'){this.effects.fillStyle(0x995a36).fillTriangle(s.x-s.w/2,s.y+s.h/2,s.x,s.y-s.h/2-4,s.x+s.w/2,s.y+s.h/2).fillStyle(rgb(s.color,0xff965a)).fillTriangle(s.x-s.w/3,s.y+s.h/2,s.x,s.y-s.h/2+3,s.x+s.w/3,s.y+s.h/2).fillStyle(0xfff0c8).fillTriangle(s.x-s.w/6,s.y+s.h/2,s.x,s.y,s.x+s.w/6,s.y+s.h/2)}
      else if(s.bossFx&&!this.bench)bossProjectileEffect(this.effects,s,this.arena.ticks,prefs.reduceMotion);
      else if(s.kind==='bullet'){
        const r=s.w/2,tint=rgb(s.color,0xf39379);
        this.effects.fillStyle(tint,.25).fillCircle(s.x,s.y,r+4).fillStyle(tint).fillCircle(s.x,s.y,r)
          .fillStyle(0xfff6df).fillCircle(s.x,s.y,Math.max(2,r*.46));
      }
      else if(s.kind==='arrow'||s.kind==='quarrel'){
        const n=Math.hypot(s.vx,s.vy)||1,dx=s.vx/n,dy=s.vy/n,x=s.x,y=s.y;
        this.effects.lineStyle(3,0x5a3c28).lineBetween(x-dx*12,y-dy*12,x+dx*8,y+dy*8).lineStyle(1,s.hostile?0xe6dcbe:0xf0dda0).lineBetween(x-dx*12,y-dy*12,x+dx*8,y+dy*8).fillStyle(0xebebf5).fillTriangle(x+dx*13,y+dy*13,x+dx*6-dy*3,y+dy*6+dx*3,x+dx*6+dy*3,y+dy*6-dx*3);
      }
    }
    if(!this.bench){
      drawCombatEffects(this.effects,this.arena,prefs.reduceMotion);
      if(swing)drawWeaponFx(this.effects,swing,grip,{x:pos[0],y:pos[1]-p.h/2},pos[1],p.ground,prefs.reduceMotion);
      this.movementFX.draw(this.effects,p,pos[0],pos[1],this.arena.ticks,this.theme(),prefs.reduceMotion);
    }
    for(const s of this.arena.sparks)if(s.active)this.effects.fillStyle(0xe9b276,Math.min(1,s.life/.15)).fillRect(s.x,s.y,2,2);
    // Native benchmark disables flashing; do not draw an extra invulnerability ring.
    this.air.clear();
    for(const a of !this.bench&&prefs.reduceMotion?[]:airParticles(this.f,this.f.initialTime+this.arena.ticks/60)){
      if(a.shape==='dot')this.air.fillStyle(a.color).fillRect(a.x,a.y,a.size,a.size);
      else {this.air.lineStyle(1,a.color);if(a.shape==='snow')this.air.lineBetween(a.x,a.y,a.x+1,a.y+2);
      else if(a.shape==='ember')this.air.lineBetween(a.x,a.y,a.x,a.y-2);
      else this.air.lineBetween(a.x-2,a.y,a.x+2,a.y).lineBetween(a.x,a.y-2,a.x,a.y+2)}
    }
    if(!this.field)this.lighting.update(this.arena,pos[0],pos[1]-p.h/2-1,this.captureTick===this.arena.ticks);
    this.audio.update(Math.min(.25,this.frameDt/1000),this.run?.fighting??(ogre?!ogre.e.dead:this.arena.enemies.some(e=>!e.dead)),
      this.arena.cues.splice(0),this.run?.active?.id==='KingBoss',this.theme());
    if(this.fpsLabel){
      this.fpsLabel.setVisible(prefs.fps).setPosition(left+8,top+68);
      if(prefs.fps)this.fpsLabel.setText(Math.round(this.game.loop.actualFps)+' FPS');
    }
    this.hud.update(this.arena,left,top,this.field instanceof FieldView?this.field.viewScale:1);
    if(!this.bench&&p.hp<=0){
      if(this.diedAt===undefined&&this.journey?.free){
        const session=sessions.get(this.journey);
        if(session){session.stopped=true;session.slots.clearFree()}
      }
      this.diedAt??=now;
      if(prefs.reduceMotion||now-this.diedAt>=410){
        this.choosing=true;this.resetCombatInput();
        deathScreen(()=>this.returnAfterDeath(),this.journey?.free?'Torna al menú principal':
          this.run?.r.ascent!==undefined?'Torna a provar aquest tram':undefined);
        return;
      }
    }
    if(p.hp>0&&this.run?.features.choice&&!this.choosing){
      this.choosing=true;this.resetCombatInput();
      discovery(this,this.run,()=>this.resumeGame());
    }
    if(p.hp>0&&this.run?.departure&&this.field&&!this.choosing){
      this.choosing=true;this.resetCombatInput();
      const stage=nextAscent(this.run);
      if(stage!==undefined&&this.openAscent(stage,stage===0))return;
      this.field.exit(()=>this.resumeGame(),()=>this.persist(),()=>this.saveEnding());
    }
    if(this.journey?.home&&this.arena.ticks-this.lastSave>=600&&!this.choosing&&this.field instanceof FieldView)this.persist();
    window.vortexPreview!.tick=this.arena.ticks;
  }
}
