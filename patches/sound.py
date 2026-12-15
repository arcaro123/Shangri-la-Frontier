"""Clean two-channel mix: exactly one background track and one effect."""
from pathlib import Path
import random
import sys
import time
import pygame

RATE=22050
EVENTS="roll slash heavy hit jump djump dash hurt coin spell shoot bomb explode heal pickup boss die land step light_attack thrust shield whip magic_fire magic_ice magic_lightning ui_move ui_confirm ui_back ui_adjust ui_error dialogue door portal chest rest lift hit_armor trap_warning curse vortex_mutation vortex_forge vortex_trade vortex_route vortex_project vortex_mastery".split()
GROUPS={
    "attack":("slash","heavy","light_attack","thrust","shield","whip","spell","shoot","bomb","magic_fire","magic_ice","magic_lightning"),
    "impact":("hit","hit_armor","hurt","explode","die"),
    "movement":("roll","jump","djump","dash","land","step"),
    "reward":("coin","heal","pickup","chest","rest","vortex_forge","vortex_trade","vortex_project","vortex_mastery"),
    "ui":("ui_move","ui_confirm","ui_back","ui_adjust","ui_error","dialogue","vortex_mutation"),
    "world":("boss","door","portal","lift","trap_warning","curse","vortex_route"),
}
CHANNELS={group:(1,) for group in GROUPS}
GAIN={"attack":.44,"impact":.42,"movement":.21,"reward":.39,"ui":.31,"world":.43}
COOLDOWNS={"roll":.36,"coin":.25,"pickup":.22,"hit":.15,"hit_armor":.18,"hurt":.24,"step":.28,"ui_move":.14,"trap_warning":.45,"boss":.8,"die":.35,"door":.3,"portal":.35,"explode":.26}
GROUP_GAP={"attack":.105,"impact":.13,"movement":.12,"reward":.18,"ui":.10,"world":.18}
EVENT_GROUP={name:group for group,events in GROUPS.items() for name in events}
PRIORITY={"hurt":3,"die":4,"boss":4,"portal":3,"ui_confirm":3,"ui_back":3,"ui_error":3,"heal":3,"explode":2,"chest":2,"curse":3}
PRIORITY.update({"roll":3,"hit":2,"hit_armor":2,"hurt":4,"trap_warning":4,"die":5,"boss":4})
PRIORITY.update(dict(vortex_mutation=3,vortex_forge=3,vortex_trade=3,vortex_route=3,vortex_project=3,vortex_mastery=4))
MAX_EFFECTS=1
MUSIC_GAIN=.56
STORY_GAIN=.51

class Sfx:
    def __init__(self):
        self.sounds={};self.enabled=False;self.volume=1.
        self.story_sound=None;self.story_active=False
        self.last={};self.group_last={};self.previous={};self.rng=random.Random()
        self.effect_channels={};self.active={};self.music_volume=.45
        self.music_key=None;self.music_clips={};self.music_channel=None
        self.effect_until=0.;self.combat_tail=0.;self.pending_theme=None
        self.pending_time=0.;self.retry_after=0.;self.current_gain=None
        root=Path(__file__).resolve().parent.parent/"assets"
        self.music_folder=root/"music"
        self.native_web=False
        self._sound=pygame.mixer.Sound
        if sys.platform=="emscripten":
            try:
                from . import browser_audio
                if browser_audio.available():
                    self.music_channel=browser_audio.BrowserChannel(0)
                    self.effect_channels={1:browser_audio.BrowserChannel(1)}
                    self._sound=browser_audio.BrowserSound
                    self.native_web=True
                    # Prevent SDL audio and Web Audio from playing concurrently.
                    if pygame.mixer.get_init():pygame.mixer.quit()
            except Exception:
                self.native_web=False
        if not self.native_web:
            try:
                if not pygame.mixer.get_init():pygame.mixer.init(RATE,-16,1,512)
                pygame.mixer.stop()
                pygame.mixer.music.stop()
                pygame.mixer.set_num_channels(2)
                pygame.mixer.set_reserved(2)
                self.music_channel=pygame.mixer.Channel(0)
                self.effect_channels={1:pygame.mixer.Channel(1)}
                self._sound=pygame.mixer.Sound
            except pygame.error:return
        for name in EVENTS:
            clips=[]
            for suffix in (("",) if name=="roll" else ("","_2","_3")):
                try:
                    snd=self._sound(str(root/"audio"/(name+suffix+".ogg")))
                    clips.append(snd)
                except (pygame.error,OSError):pass
            if clips:self.sounds[name]=clips
        self.enabled=bool(self.sounds)
        try:self.story_sound=self._sound(str(root/"audio"/"story_ambient.ogg"))
        except (pygame.error,OSError):pass
        self.set_volume(self.volume)
        self.set_music_volume(self.music_volume)

    def set_volume(self,v):
        self.volume=max(0.,min(1.,v))
        for name,clips in self.sounds.items():
            for snd in clips:snd.set_volume((0.40 if name=="roll" else GAIN[EVENT_GROUP[name]])*self.volume)
        if self.volume==0:self._stop_effect()

    def _stop_effect(self):
        for ch in self.effect_channels.values():ch.stop()
        self.active.clear()
        self.effect_until=0.

    def _expire_effect(self,now):
        # Do not rely on get_busy() for effect gating: web audio state may lag.
        if self.active and now>=self.effect_until:
            self._stop_effect()

    def play(self,name):
        if not self.enabled or self.volume<=0:return
        clips=self.sounds.get(name)
        if not clips:return
        group=EVENT_GROUP[name]
        if self.story_active and group!="ui":return
        now=time.monotonic()
        self._expire_effect(now)
        if now-self.last.get(name,-100)<COOLDOWNS.get(name,.18):return
        if now-self.group_last.get(group,-100)<GROUP_GAP[group]:return
        rank=PRIORITY.get(name,1)
        if self.active:
            old_event,old_rank,old_time=self.active[1]
            # No overlapping effects or queued bursts. Important cues can replace
            # a less important cue, but cannot continuously restart themselves.
            if old_event==name or rank<=old_rank or now-old_time<.045:return
        candidates=[i for i in range(len(clips)) if i!=self.previous.get(name)] or [0]
        idx=self.rng.choice(candidates)
        snd=clips[idx]
        ch=self.effect_channels[1]
        self._stop_effect()
        try:
            ch.play(snd,loops=0)
            ch.set_volume(1.)
        except pygame.error:return
        self.previous[name]=idx;self.last[name]=now;self.group_last[group]=now
        self.active[1]=(name,rank,now)
        # Keep a small silent guard between effects, even if get_busy is inaccurate.
        self.effect_until=now+max(.12,float(snd.get_length()))+.045
        self._apply_music_gain(now)

    def _stop_music(self):
        if self.music_channel is not None:self.music_channel.stop()
        self.music_key=None;self.current_gain=None

    def _music_clip(self,key):
        if key=="__story__":return self.story_sound
        if key not in self.music_clips:
            try:self.music_clips[key]=self._sound(str(self.music_folder/(key+".ogg")))
            except (pygame.error,OSError):
                try:self.music_clips[key]=self._sound(str(self.music_folder/"coves.ogg"))
                except (pygame.error,OSError):return None
        return self.music_clips[key]

    def _apply_music_gain(self,now):
        if self.music_channel is None:return
        gain=self.music_volume*(STORY_GAIN if self.story_active else MUSIC_GAIN)
        if self.active and now<self.effect_until:gain*=.65
        if self.current_gain is None or abs(gain-self.current_gain)>.002:
            self.music_channel.set_volume(gain)
            self.current_gain=gain

    def _select_music(self,key,now):
        if self.music_channel is None:return
        if self.music_volume<=0:
            if self.music_key is not None:self._stop_music()
            return
        if key==self.music_key:return
        if now<self.retry_after:return
        clip=self._music_clip(key)
        if clip is None:
            self.retry_after=now+2.
            return
        # The SAME physical channel is used for story, biome, menu and combat.
        # Hard-stop before changing tracks; never crossfade two concurrent tracks.
        self._stop_music()
        try:
            clip.set_volume(1.)
            self.music_channel.play(clip,loops=-1,fade_ms=180)
            self.music_key=key
            self._apply_music_gain(now)
        except pygame.error:
            self._stop_music()
            self.retry_after=now+2.

    def start_story(self):
        if self.story_active:return
        self.story_active=True
        self._stop_effect()
        self._stop_music()
        self.pending_theme=None;self.pending_time=0.;self.combat_tail=0.;self.retry_after=0.
        self._select_music("__story__",time.monotonic())

    def stop_story(self):
        self.story_active=False
        self._stop_effect()
        self._stop_music()
        self.pending_theme=None;self.pending_time=0.;self.combat_tail=0.;self.retry_after=0.

    def set_music_volume(self,value):
        self.music_volume=max(0.,min(1.,value))
        if self.music_volume<=0:self._stop_music()
        else:self._apply_music_gain(time.monotonic())

    def update_music(self,theme,combat,dt):
        if self.music_channel is None:return
        now=time.monotonic()
        self._expire_effect(now)
        if self.story_active:
            self._select_music("__story__",now)
            self._apply_music_gain(now)
            return
        if theme is None:
            if self.music_key is not None:self._stop_music()
            self.combat_tail=0.;self.pending_theme=None;self.pending_time=0.
            return
        dt=max(0.,min(.25,dt))
        theme={"arena":"combat","torre":"tron"}.get(theme,theme)
        if theme in ("menu","santuari"):
            self.combat_tail=0.
        elif combat:
            self.combat_tail=2.
        else:
            self.combat_tail=max(0.,self.combat_tail-dt)
        target="combat" if self.combat_tail>0. and theme not in ("menu","santuari") else theme
        if target!=self.pending_theme:
            self.pending_theme=target;self.pending_time=0.
        else:
            self.pending_time+=dt
        # Require a stable theme for a short time when crossing biome boundaries.
        # On the browser, never restart an infinite loop just because get_busy
        # briefly reports false. Only a deliberate change can start a new one.
        if self.music_key is None or self.pending_time>=.35:
            self._select_music(target,now)
        self._apply_music_gain(now)
