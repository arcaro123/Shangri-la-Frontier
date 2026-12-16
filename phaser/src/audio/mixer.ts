import Phaser from 'phaser';
import type {AudioSpec} from '../core/types';
import {CueGate} from './gate';
export class ArenaAudio{
  gate:CueGate;music:Phaser.Sound.BaseSound|null=null;effect:Phaser.Sound.BaseSound|null=null;
  sounds=new Map<string,Phaser.Sound.BaseSound>();prev=new Map<string,number>();enabled=false;track='';tail=0;pending='';pendingTime=0;
  constructor(readonly scene:Phaser.Scene,readonly spec:AudioSpec,readonly muted:boolean){
    this.gate=new CueGate(spec);
  }
  static preload(scene:Phaser.Scene,spec:AudioSpec){
    for(const e of Object.values(spec.events))for(const path of e.clips)scene.load.audio(path,[import.meta.env.BASE_URL+'fixture/'+path]);
    for(const path of Object.values(spec.music))scene.load.audio(path,[import.meta.env.BASE_URL+'fixture/'+path]);
  }
  unlock(){
    if(this.muted)return;
    this.enabled=true;
    const manager=this.scene.sound as Phaser.Sound.WebAudioSoundManager;
    if(manager.context?.state==='suspended')void manager.context.resume().catch(()=>{});
  }
  private sound(path:string){
    let s=this.sounds.get(path);if(!s){s=this.scene.sound.add(path);this.sounds.set(path,s)}return s
  }
  update(dt:number,combat:boolean,cues:string[]){
    if(!this.enabled||this.muted||this.scene.sound.locked)return;
    const now=performance.now()/1000;
    if(this.gate.active&&now>=this.gate.active.until){this.effect?.stop();this.gate.active=null}
    for(const name of cues){
      if(!this.gate.admit(name,now))continue;
      const e=this.spec.events[name],prev=this.prev.get(name);
      const idx=prev===undefined?0:(prev+1)%e.clips.length;
      const s=this.sound(e.clips[idx]);
      this.effect?.stop();
      if(s.play({volume:e.gain,loop:false})){
        this.effect=s;this.prev.set(name,idx);
        this.gate.commit(name,now,s.duration||.2);
      }
    }
    this.tail=combat?2:Math.max(0,this.tail-dt);
    const target=this.tail>0?'combat':'coves';
    if(target!==this.pending){this.pending=target;this.pendingTime=0}else this.pendingTime+=dt;
    const gain=.45*this.spec.musicGain*(this.gate.active?.65:1);
    if(this.track!==target&&(!this.track||this.pendingTime>=.35)){
      this.music?.stop();const s=this.sound(this.spec.music[target]);
      if(s.play({volume:gain,loop:true})){this.music=s;this.track=target}else{this.track='';this.music=null}
    }
    if(this.music&&'setVolume' in this.music)(this.music as Phaser.Sound.WebAudioSound).setVolume(gain)
  }
}
