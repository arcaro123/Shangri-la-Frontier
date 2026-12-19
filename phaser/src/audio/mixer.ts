import type {Region} from '../world/region';
import {prefs} from '../ui/preferences';
import type Phaser from 'phaser';
import type {AudioSpec} from '../core/types';
import {CueGate} from './gate';

export class ArenaAudio{
  readonly gate:CueGate;
  private music:Phaser.Sound.BaseSound|null=null;
  private effect:Phaser.Sound.BaseSound|null=null;
  private sounds=new Map<string,Phaser.Sound.BaseSound>();
  private previous=new Map<string,string>();
  private enabled=false;
  private track='';
  private tail=0;
  private pending='';
  private pendingTime=0;
  private gain=0;

  constructor(readonly scene:Phaser.Scene,readonly spec:AudioSpec,readonly muted:boolean){
    this.gate=new CueGate(spec);
  }
  static preload(scene:Phaser.Scene,spec:AudioSpec,r?:Region){
    const tracks=r?.id===-1?['santuari']:[r?.theme,'combat','coves',r?.id===5?'final_guardian':'',r?.exterior?'exterior':''];
    for(const [name,e] of Object.entries(spec.events)){
      if(r&&name.startsWith('biome_')&&name!=='biome_'+r.theme)continue;
      if(r?.id===-1&&['world','impact'].includes(e.group))continue;
      for(const path of e.clips)scene.load.audio(path,[import.meta.env.BASE_URL+'fixture/'+path]);
    }
    for(const [name,path] of Object.entries(spec.music))if(!r||tracks.includes(name))
      scene.load.audio(path,[import.meta.env.BASE_URL+'fixture/'+path]);
  }
  unlock(){
    if(this.muted)return;
    this.enabled=true;
    const manager=this.scene.sound as Phaser.Sound.WebAudioSoundManager;
    if(manager.context?.state==='suspended')void manager.context.resume().catch(()=>{});
  }
  private sound(path:string){
    let s=this.sounds.get(path);
    if(!s){s=this.scene.sound.add(path);this.sounds.set(path,s)}
    return s;
  }
  applyVolume(){
    if(this.music&&'setVolume' in this.music){
      this.gain=this.spec.musicGain*prefs.music*prefs.volume/10000;
      (this.music as Phaser.Sound.WebAudioSound).setVolume(this.gain);
    }
    if(this.effect&&'setVolume' in this.effect&&this.gate.active){
      (this.effect as Phaser.Sound.WebAudioSound).setVolume(this.spec.events[this.gate.active.name].gain*prefs.effects*prefs.volume/10000);
    }
  }
  update(dt:number,combat:boolean,cues:string[],finalGuardian=false,theme='coves'){
    if(!this.enabled||this.muted||this.scene.sound.locked)return;
    const now=performance.now()/1000;
    if(this.gate.active&&now>=this.gate.active.until){this.effect?.stop();this.gate.active=null}
    for(const name of cues){
      if(!this.gate.admit(name,now))continue;
      const e=this.spec.events[name];
      // Native Sfx skips unavailable clips and excludes the last variant.
      const loaded=e.clips.filter(path=>this.scene.cache.audio.exists(path));
      if(!loaded.length)continue;
      const choices=loaded.length===1?loaded:loaded.filter(path=>path!==this.previous.get(name));
      const path=choices[Math.floor(Math.random()*choices.length)];
      const s=this.sound(path);
      this.effect?.stop();
      this.gate.active=null;
      if(s.play({volume:e.gain*(prefs.effects*prefs.volume/10000),loop:false})){
        this.effect=s;this.previous.set(name,path);
        // Browser decoders can trim a few ms from Vorbis clips. The native
        // gate uses the encoded lengths regardless of output sample rate.
        this.gate.commit(name,now,this.spec.durations[path]);
      }
    }
    dt=Math.max(0,Math.min(.25,dt));
    this.tail=combat?2:Math.max(0,this.tail-dt);
    const target=this.tail>0?(finalGuardian?'final_guardian':'combat'):theme;
    if(target!==this.pending){this.pending=target;this.pendingTime=0}else this.pendingTime+=dt;
    const gain=this.spec.musicGain*(prefs.music*prefs.volume/10000)*(this.gate.active?.65:1);
    if(this.track!==target&&(!this.track||this.pendingTime>=.35)){
      const path=this.spec.music[target];
      const available=this.scene.cache.audio.exists(path)?path:this.spec.music.coves;
      if(this.scene.cache.audio.exists(available)){
        const s=this.sound(available);
        this.music?.stop();
        if(s.play({volume:gain,loop:true})){this.music=s;this.track=target;this.gain=gain}
        else{this.track='';this.music=null}
      }
    }
    if(this.music&&'setVolume' in this.music&&Math.abs(gain-this.gain)>.002){
      (this.music as Phaser.Sound.WebAudioSound).setVolume(gain);
      this.gain=gain;
    }
  }
}
