"""Bounded original sound mix, with independent channels and anti-repeat gates."""
from pathlib import Path
import random
import time
import pygame

RATE=22050
EVENTS="slash heavy hit jump djump dash hurt coin spell shoot bomb explode heal pickup boss die land step light_attack thrust shield whip magic_fire magic_ice magic_lightning ui_move ui_confirm ui_back ui_adjust ui_error dialogue door portal chest rest lift hit_armor trap_warning curse".split()
GROUPS={
    "attack":("slash","heavy","light_attack","thrust","shield","whip","spell","shoot","bomb","magic_fire","magic_ice","magic_lightning"),
    "impact":("hit","hit_armor","hurt","explode","die"),
    "movement":("jump","djump","dash","land","step"),
    "reward":("coin","heal","pickup","chest","rest"),
    "ui":("ui_move","ui_confirm","ui_back","ui_adjust","ui_error","dialogue"),
    "world":("boss","door","portal","lift","trap_warning","curse"),
}
CHANNELS={"attack":(3,4),"impact":(5,6),"movement":(7,),"reward":(8,),"ui":(9,),"world":(10,11)}
GAIN={"attack":.40,"impact":.36,"movement":.22,"reward":.36,"ui":.34,"world":.40}
COOLDOWNS={"coin":.25,"pickup":.22,"hit":.15,"hit_armor":.18,"hurt":.24,"step":.28,"ui_move":.14,"trap_warning":.45,"boss":.8,"die":.35,"door":.3,"portal":.35,"explode":.26}
GROUP_GAP={"attack":.105,"impact":.13,"movement":.12,"reward":.18,"ui":.10,"world":.18}
EVENT_GROUP={name:group for group,events in GROUPS.items() for name in events}
PRIORITY={"hurt":3,"die":4,"boss":4,"portal":3,"ui_confirm":3,"ui_back":3,"ui_error":3,"heal":3,"explode":2,"chest":2,"curse":3}
MAX_EFFECTS=4

class Sfx:
    def __init__(self):
        self.sounds={};self.enabled=False;self.volume=1.
        self.story_sound=None;self.story_channel=None;self.story_active=False
        self.last={};self.group_last={};self.previous={};self.rng=random.Random()
        self.effect_channels={};self.active={};self.music_volume=.45
        self.music_key=None;self.music_clips={};self.music_channel=None;self.combat_channel=None;self.combat_mix=0.
        root=Path(__file__).resolve().parent.parent/"assets"
        self.music_folder=root/"music"
        try:
            if not pygame.mixer.get_init():pygame.mixer.init(RATE,-16,1,512)
            pygame.mixer.set_num_channels(12)
            pygame.mixer.set_reserved(12)
            self.music_channel=pygame.mixer.Channel(0);self.combat_channel=pygame.mixer.Channel(1)
            self.story_channel=pygame.mixer.Channel(2)
            self.effect_channels={i:pygame.mixer.Channel(i) for ids in CHANNELS.values() for i in ids}
        except pygame.error:return
        for name in EVENTS:
            clips=[]
            for suffix in ("","_2","_3"):
                try:
                    snd=pygame.mixer.Sound(str(root/"audio"/(name+suffix+".ogg")))
                    snd.set_volume(GAIN[EVENT_GROUP[name]])
                    clips.append(snd)
                except (pygame.error,OSError):pass
            if clips:self.sounds[name]=clips
        self.enabled=bool(self.sounds)
        try:self.story_sound=pygame.mixer.Sound(str(root/"audio"/"story_ambient.ogg"))
        except (pygame.error,OSError):pass
        self.set_volume(self.volume)
        self.set_music_volume(self.music_volume)

    def set_volume(self,v):
        self.volume=max(0.,min(1.,v))
        for name,clips in self.sounds.items():
            for snd in clips:snd.set_volume(GAIN[EVENT_GROUP[name]]*self.volume)
        if self.volume==0:
            for ch in self.effect_channels.values():ch.stop()
            self.active.clear()

    def play(self,name):
        if not self.enabled or self.volume<=0:return
        clips=self.sounds.get(name)
        if not clips:return
        group=EVENT_GROUP[name]
        if self.story_active and group!="ui":return
        now=time.monotonic()
        for i in tuple(self.active):
            if not self.effect_channels[i].get_busy():self.active.pop(i,None)
        # One copy of any sound, even when several enemies report the same event.
        if any(event==name for event,_,_ in self.active.values()):return
        if now-self.last.get(name,-100)<COOLDOWNS.get(name,.16):return
        rank=PRIORITY.get(name,1)
        if rank<3 and now-self.group_last.get(group,-100)<GROUP_GAP[group]:return
        free=next((i for i in CHANNELS[group] if i not in self.active),None)
        if free is None:
            weaker=[i for i in CHANNELS[group] if self.active[i][1]<rank]
            if not weaker:return
            free=min(weaker,key=lambda i:(self.active[i][1],self.active[i][2]))
            self.effect_channels[free].stop();self.active.pop(free,None)
        if len(self.active)>=MAX_EFFECTS:
            weaker=[i for i in self.active if self.active[i][1]<rank]
            if not weaker:return
            victim=min(weaker,key=lambda i:(self.active[i][1],self.active[i][2]))
            self.effect_channels[victim].stop();self.active.pop(victim,None)
        candidates=[i for i in range(len(clips)) if i!=self.previous.get(name)] or [0]
        idx=self.rng.choice(candidates)
        try:self.effect_channels[free].play(clips[idx])
        except pygame.error:return
        self.previous[name]=idx;self.last[name]=now;self.group_last[group]=now
        self.active[free]=(name,rank,now)

    def start_story(self):
        if self.story_channel is None:return
        self.story_active=True
        for ch in self.effect_channels.values():ch.stop()
        self.active.clear()
        if self.music_channel:self.music_channel.stop()
        if self.combat_channel:self.combat_channel.stop()
        self.music_key=None;self.combat_mix=0.
        if self.story_sound and not self.story_channel.get_busy():
            self.story_channel.play(self.story_sound,loops=-1,fade_ms=500)

    def stop_story(self):
        self.story_active=False
        if self.story_channel:self.story_channel.stop()

    def set_music_volume(self,value):
        self.music_volume=max(0.,min(1.,value))
        if self.story_sound:self.story_sound.set_volume(.42*self.music_volume)
        if self.music_channel:self.music_channel.set_volume(.55*self.music_volume)
        if self.combat_channel:self.combat_channel.set_volume(.25*self.music_volume*self.combat_mix)

    def update_music(self,theme,combat,dt):
        if self.music_channel is None:return
        if theme is None or self.story_active:
            if self.music_key is not None or self.music_channel.get_busy():self.music_channel.stop()
            if self.combat_channel.get_busy():self.combat_channel.stop()
            self.music_key=None;self.combat_mix=0.
            return
        theme={"arena":"combat","torre":"tron"}.get(theme,theme)
        # Never layer the same combat track over itself.
        combat=bool(combat and theme!="combat")
        if theme!=self.music_key or not self.music_channel.get_busy():
            if theme not in self.music_clips:
                try:self.music_clips[theme]=pygame.mixer.Sound(str(self.music_folder/(theme+".ogg")))
                except (pygame.error,OSError):
                    try:self.music_clips[theme]=pygame.mixer.Sound(str(self.music_folder/"coves.ogg"))
                    except (pygame.error,OSError):return
            self.music_channel.play(self.music_clips[theme],loops=-1,fade_ms=600)
            self.music_key=theme
        if combat and not self.combat_channel.get_busy():
            try:
                if "combat" not in self.music_clips:self.music_clips["combat"]=pygame.mixer.Sound(str(self.music_folder/"combat.ogg"))
                self.combat_channel.set_volume(0.)
                self.combat_channel.play(self.music_clips["combat"],loops=-1,fade_ms=300)
            except (pygame.error,OSError):pass
        goal=1. if combat else 0.
        self.combat_mix+=(goal-self.combat_mix)*min(1.,dt*2.8)
        self.music_channel.set_volume(self.music_volume*.55*(1-.48*self.combat_mix))
        self.combat_channel.set_volume(self.music_volume*.25*self.combat_mix)
        if not combat and self.combat_mix<.01 and self.combat_channel.get_busy():self.combat_channel.stop()
