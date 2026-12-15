"""Verify the runtime sprite loader, fog, map palette and bounded mixer."""
import os
os.environ["SDL_VIDEODRIVER"]="dummy"
os.environ["SDL_AUDIODRIVER"]="dummy"
import pygame
from pathlib import Path
from types import SimpleNamespace
pygame.init()
pygame.display.set_mode((960,540))
from deepcells import sprites, map_art, sound

class Room:
    grid=["##..##","##..##","##==##","######"]
    w=6;h=4
    def tile(self,x,y):
        return self.grid[y][x] if 0<=x<self.w and 0<=y<self.h else "#"
    def theme_at(self,x,y):return "coves" if x<3 else "gel"
    def secret_hidden(self,x,y):return (x,y)==(3,1)
r=Room()
m=map_art.build(r)
assert m.get_at((6,0))!=m.get_at((9,0))
for y in range(m.get_height()):
    for x in range(m.get_width()):
        assert tuple(m.get_at((x,y)))[:3]!=(255,255,255)
g=SimpleNamespace(room=r,reveal=[[False]*r.w for _ in range(r.h)])
g.reveal[0][2]=True;g.reveal[1][3]=True
seen=map_art.revealed(g)
assert seen.get_at((6,0)).a==255
assert seen.get_at((9,0)).a==0
assert seen.get_at((9,3)).a==0
# Lazy atlas: only revealed cells invoke the material painter. Fog and
# all visible pixels must be exactly equal to a fully rendered reference.
class LargeRoom:
    w,h=200,80
    grid=[list("."*200) for _ in range(80)]
    queries=0
    def tile(self,x,y):return self.grid[y][x] if 0<=x<self.w and 0<=y<self.h else "#"
    def theme_at(self,x,y):
        self.queries+=1
        return "coves" if x<100 else "gel"
    def secret_hidden(self,x,y):return (x,y)==(5,5)
lr=LargeRoom();lg=SimpleNamespace(room=lr,reveal=[bytearray(lr.w) for _ in range(lr.h)])
for y in range(4,8):
    for x in range(4,8):lg.reveal[y][x]=1
lazy=map_art.revealed(lg)
assert lr.queries==15 and lg._map_art_master is None
ref=map_art.build(lr)
for y in range(lr.h):
    for x in range(lr.w):
        rect=(x*3,y*3,3,3)
        visible=lg.reveal[y][x] and not lr.secret_hidden(x,y)
        tile=lazy.subsurface(rect)
        if visible:assert pygame.image.tobytes(tile,"RGBA")==pygame.image.tobytes(ref.subsurface(rect),"RGBA")
        else:assert not tile.get_bounding_rect().width
lg.reveal[8][8]=1;map_art.copy_cell(lg,8,8)
assert lazy.get_at((24,24))==ref.get_at((24,24))
print("Lazy map: painted 15/16000 cells initially; byte-identical revealed material pixels.")

out=Path("polish-preview");out.mkdir(exist_ok=True)
map_preview=pygame.transform.scale(m,(216,144))
pygame.image.save(map_preview,str(out/"map-palette.png"))
for i,w in enumerate((60,52,80,64,72,80,48)):
    prop=sprites.prop(i)
    assert prop.get_size()==(w,88)
    assert prop.get_bounding_rect().bottom>=83
    pygame.image.save(pygame.transform.scale(prop,(w*3,264)),str(out/("prop-%s.png"%i)))
mix=sound.Sfx()
assert mix.enabled and mix.effect_channels, "Audio mixer did not initialize"
for name in ("roll","slash","hit","coin","step","ui_move","trap_warning"):
    assert name in mix.sounds,name
# All new service cues are distinct, loaded by the actual mixer and
# available in the Web Audio duration manifest. Keep the one-effect rule.
import hashlib,json
names=("mutation","forge","trade","route","project","mastery")
manifest=json.loads(Path("assets/native_audio_lengths.json").read_text())
assert len({hashlib.sha256(Path("assets/audio/vortex_"+k+".ogg").read_bytes()).digest() for k in names})==6
for k in names:
    name="vortex_"+k
    assert name in mix.sounds and .25<=manifest["audio/"+name+".ogg"]<=.65
    mix._stop_effect();mix.last.clear();mix.group_last.clear()
    mix.play(name);assert mix.active[1][0]==name and len(mix.active)==1
mix._stop_effect();mix.last.clear();mix.group_last.clear()
for _ in range(50):mix.play("hit")
assert sum(v[0]=="hit" for v in mix.active.values())<=1
assert len(mix.active)==1
for _ in range(12):
    for name in sound.EVENTS:mix.play(name)
assert len(mix.active)<=sound.MAX_EFFECTS
assert len({v[0] for v in mix.active.values()})==len(mix.active)
mix._stop_effect()
mix.last.clear();mix.group_last.clear()
mix.play("roll")
assert mix.active[1][0]=="roll" and .28<=mix.sounds["roll"][0].get_length()<=.30
for _ in range(50):mix.play("step");mix.play("land");mix.play("roll")
assert mix.active[1][0]=="roll"
mix.set_volume(0)
assert not mix.active and not any(ch.get_busy() for ch in mix.effect_channels.values())
mix.set_volume(.8)
mix.start_story()
mix.update_music(None,False,.03)
mix.play("hit")
assert not mix.active and mix.music_key=="__story__" and mix.music_channel.get_busy()
mix.stop_story()
assert mix.music_key is None and not mix.music_channel.get_busy()
assert pygame.mixer.get_num_channels()==2
mix.update_music("coves",False,.03)
assert mix.music_key=="coves"
for _ in range(20):mix.update_music("coves",True,.03)
assert mix.music_key=="combat"
for _ in range(100):mix.update_music("coves",False,.03)
assert mix.music_key=="coves"
mix.set_music_volume(0.)
assert not mix.music_channel.get_busy()
mix.set_music_volume(.45)
mix.update_music("menu",False,.03)
assert mix.music_key=="menu"
# Fake web channel whose get_busy always returns false. Music should not
# restart, and every effect/track must stop before its replacement starts.
class WebChannel:
    def __init__(self):
        self.calls=0;self.stops=0;self.playing=False
    def get_busy(self):return False
    def play(self,*args,**kwargs):
        assert not self.playing
        self.playing=True;self.calls+=1
    def stop(self):self.stops+=1;self.playing=False
    def set_volume(self,v):assert 0<=v<=1
mix._stop_music()
mix._stop_effect()
mix.music_channel=WebChannel()
mix.effect_channels={1:WebChannel()}
mix.update_music("coves",False,.03)
for _ in range(100):mix.update_music("coves",False,.03)
assert mix.music_channel.calls==1
mix.last.clear();mix.group_last.clear()
mix.play("hit")
for _ in range(100):mix.play("hit")
assert mix.effect_channels[1].calls==1 and len(mix.active)==1
for _ in range(20):mix.update_music("coves",True,.03)
assert mix.music_channel.calls==2
for _ in range(50):mix.update_music("coves",True,.03)
assert mix.music_channel.calls==2
mix.start_story()
for _ in range(100):mix.update_music(None,False,.03)
assert mix.music_channel.calls==3 and mix.music_key=="__story__"
mix.stop_story()
assert not mix.music_channel.playing and not mix.active
pygame.quit()
print("Polish checks: coloured map, fog, seven runtime props, single music channel, single effect channel, track switching and false-busy web regression passed.")
