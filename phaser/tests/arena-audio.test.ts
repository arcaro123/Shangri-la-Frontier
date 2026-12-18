import type Phaser from 'phaser';
import {readFileSync} from 'node:fs';
import {afterEach,describe,it,expect,vi} from 'vitest';
import {ArenaAudio} from '../src/audio/mixer';
import type {Action,Fixture} from '../src/core/types';
import {Arena} from '../src/world/arena';

const fixture=JSON.parse(readFileSync('phaser-audit/fixture.json','utf8')) as Fixture;
type Event=[number,string];
type Playback=[number,string,number];
const native=JSON.parse(readFileSync('phaser-audit/audio-traces.json','utf8')) as {
  ticks:number;requests:Event[];plays:Playback[];gains:[number,number][];
};

// Replace the output device, keeping the simulation, gate and mixer intact.
function capture(muted=false){
  const plays:Playback[]=[],gains:[number,number][]=[],tracks:string[]=[];
  const playing=new Set<string>(),missing=new Set<string>();
  let tick=0;
  vi.spyOn(performance,'now').mockImplementation(()=>tick*1000/60);
  vi.spyOn(Math,'random').mockReturnValue(0);
  const scene={
    cache:{audio:{exists:(path:string)=>!missing.has(path)}},
    sound:{locked:false,add:(path:string)=>{
      const name=path.replace('sound/','audio/');
      const setVolume=(gain:number)=>gains.push([tick,gain]);
      return {
        play({volume,loop}:{volume:number;loop:boolean}){
          if(loop){tracks.push(path);setVolume(volume)}
          else plays.push([tick,name,volume]);
          playing.add(path);
          return true;
        },
        setVolume,
        stop(){playing.delete(path)},
      };
    }},
  };
  const mixer=new ArenaAudio(scene as unknown as Phaser.Scene,fixture.audio,muted);
  return {mixer,scene,tracks,plays,gains,missing,playing,step(cues:string[],combat=true){
    tick++;
    mixer.update(1/60,combat,cues);
    expect(playing.size).toBeLessThanOrEqual(2);
  }};
}

afterEach(()=>vi.restoreAllMocks());
describe('F2 combat audio',()=>{
  it('switches to the final theme and restores combat music after leaving the king',()=>{
    const {mixer,tracks}=capture();
    mixer.unlock();
    for(const king of [false,true,false])for(let i=0;i<30;i++)mixer.update(1/60,true,[],king);
    const {combat,final_guardian}=fixture.audio.music;
    expect(tracks).toEqual([combat,final_guardian,combat]);
  });

  it('matches the native combat requests, admitted effects and ducking over the same 600 ticks',()=>{
    const arena=new Arena(fixture),device=capture(),requests:Event[]=[];
    device.mixer.unlock();
    let previous=new Set<Action>();
    for(const frame of fixture.script){
      const held=new Set(frame),pressed=new Set(frame.filter(key=>!previous.has(key)));
      arena.step(1/60,{held,pressed});previous=held;
      for(const cue of arena.cues)requests.push([arena.ticks,cue]);
      device.step(arena.cues.splice(0),!arena.ogre.e.dead);
    }
    expect(arena.ticks).toBe(native.ticks);
    expect(native.plays.length).toBeGreaterThan(0);
    expect(requests).toEqual(native.requests);
    expect(device.plays).toEqual(native.plays);
    expect(device.gains).toEqual(native.gains);
    expect(device.tracks).toEqual([fixture.audio.music.combat]);
  });
  it('stays silent until unlocked, never queues stale cues or plays in benchmark mode',()=>{
    const device=capture();
    device.step(['jump']);
    device.scene.sound.locked=true;
    device.mixer.unlock();device.step(['jump']);
    expect(device.playing.size).toBe(0);
    device.scene.sound.locked=false;
    device.step([]);
    expect(device.plays).toEqual([]);
    const bench=capture(true);
    bench.mixer.unlock();bench.step(['roll']);
    expect(bench.playing.size).toBe(0);
  });
  it('holds combat music through the native two-second tail and stable-theme delay',()=>{
    const device=capture();
    device.mixer.unlock();device.step([]);
    for(let i=0;i<140;i++)device.step([],false);
    expect(device.tracks).toEqual([fixture.audio.music.combat]);
    for(let i=0;i<3;i++)device.step([],false);
    expect(device.tracks).toEqual([fixture.audio.music.combat,fixture.audio.music.coves]);
    expect([...device.playing]).toEqual([fixture.audio.music.coves]);
  });
  it('can play with missing OGG clips without silencing the other channel',()=>{
    const device=capture();
    device.missing.add(fixture.audio.events.roll.clips[0]);
    device.missing.add(fixture.audio.music.combat);
    device.mixer.unlock();device.step(['roll','jump']);
    expect(device.plays).toEqual([[1,'audio/jump.ogg',fixture.audio.events.jump.gain]]);
    expect(device.tracks).toEqual([fixture.audio.music.coves]);
  });
});
