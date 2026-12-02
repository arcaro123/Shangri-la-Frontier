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
for name in ("slash","hit","coin","step","ui_move","trap_warning"):
    assert name in mix.sounds,name
for _ in range(50):mix.play("hit")
assert sum(v[0]=="hit" for v in mix.active.values())<=1
assert len(mix.active)==1
for _ in range(12):
    for name in sound.EVENTS:mix.play(name)
assert len(mix.active)<=sound.MAX_EFFECTS
assert len({v[0] for v in mix.active.values()})==len(mix.active)
mix.set_volume(0)
assert not mix.active and not any(ch.get_busy() for ch in mix.effect_channels.values())
mix.set_volume(.8)
mix.start_story()
mix.update_music(None,False,.03)
mix.play("hit")
assert not mix.active and not mix.music_channel.get_busy() and not mix.combat_channel.get_busy()
mix.stop_story()
pygame.quit()
print("Polish checks: coloured map, fog, seven runtime props, bounded sound mix and story isolation passed.")
