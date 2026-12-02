import os
os.environ["SDL_VIDEODRIVER"]="dummy"
os.environ["SDL_AUDIODRIVER"]="dummy"
import pygame
pygame.init();pygame.display.set_mode((960,540))
from deepcells.entities import Player,Golem,Ogre,Walker,Archer,Charger
from deepcells.rooms import Room
from deepcells.collision import covered_tiles
from deepcells.settings import TILE
from deepcells import ui_polish
room=Room("test","test",40,12)
for y in range(12):room.grid[y]=["."]*40
for y in (6,9,10,11):room.grid[y]=["#"]*40
p=Player();p.x=300;p.y=9*TILE-p.h;p.vx=0;p.on_ground=True
for i in range(30):
    p.vy=-900;p.move(.075,room)
    assert p.y>=7*TILE-.02,(p.y,p.hit_ceiling)
    assert not any(room.is_solid(tx,ty) for tx,ty in covered_tiles((p.x,p.y,p.w,p.h),TILE))
    assert p.hit_ceiling
    p.vy=900;p.move(.075,room)
    assert p.y+p.h<=9*TILE+.02
    assert p.on_ground
# Upward passage through a one-way platform stays available.
room.grid[6]=["="]*40
p.y=9*TILE-p.h;p.vy=-900;p.move(.075,room)
assert p.y<7*TILE
# Verify equal physical dimensions and real portrait/prop rendering.
a=Ogre(600,288,"og",size="gran")
b=Golem(600,288,"go",size="gran")
assert (a.w,a.h)==(b.w,b.h)
for size in ("petit","mitja","gran"):
    for elite in (False,True):
        giant=Ogre(600,288,"og",size=size,elite=elite)
        for cls in (Walker,Archer,Charger):
            goblin=cls(600,288,"gob",size=size,elite=elite)
            assert p.h<goblin.h<giant.h,(cls.__name__,size,goblin.h,giant.h)
            assert goblin.y+goblin.h==288
print("Goblin variants: smaller hitboxes and unchanged foot anchoring passed.")
assert ui_polish.portrait().get_bounding_rect().width>40
assert ui_polish.station_art("forge").get_bounding_rect().bottom==88
for i in range(3):assert ui_polish.scroll_icon(i).get_bounding_rect().height>70
pygame.quit()
print("Swept double-jump ceiling and ground, one-way platforms, same-size golem and UI assets passed.")
