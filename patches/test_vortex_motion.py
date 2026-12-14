"""Vortex: native controller constants, queued dash, attack timing, real title."""
from types import SimpleNamespace as NS
from deepcells import vortex_motion as V
assert V.JUMP_BUFFER==.15 and V.COYOTE==.11
assert V.acceleration(True,0)>V.acceleration(True,1)>V.acceleration(False,1)
p=NS(dead=False,stun=0,jbuf=0.,abuf=0.)
room=object()
i=NS(pressed=lambda k:k=="dash")
assert V.dash_tick(p,i,room,.016)
i.pressed=lambda k:False
assert V.dash_tick(p,i,room,.06)
V.take_dash(p);assert not V.dash_tick(p,i,room,.01)
i.pressed=lambda k:k=="dash";assert V.dash_tick(p,i,room,.016)
i.pressed=lambda k:False;assert not V.dash_tick(p,i,object(),.01)
i.pressed=lambda k:k=="dash";assert V.dash_tick(p,i,room,.016)
i.pressed=lambda k:False;assert not V.dash_tick(p,i,room,.12)
p.stun=.1;i.pressed=lambda k:True;assert not V.dash_tick(p,i,room,.016)
calls=[];p.atk={}
@V.attack_substeps
def update(p,dt,g):calls.append(dt)
update(p,.075,None);assert abs(sum(calls)-.075)<1e-8 and max(calls)<=1/120
print("Vortex controller constants, bounded dash and attack substeps passed.")

import os
os.environ["SDL_VIDEODRIVER"]="dummy";os.environ["SDL_AUDIODRIVER"]="dummy"
import pygame
from pathlib import Path
from deepcells.game import Game
from deepcells.entities import Player
from deepcells.rooms import Room
from deepcells.settings import TILE
old=pygame.display.set_mode
pygame.display.set_mode=lambda size,flags=0,*a,**kw:old(size,0)
g=Game();pygame.display.set_mode=old
g.load_level(0);g.mode="play"
# Exercise the actual installed Player.update on a simple, collision-valid floor.
r=Room("test","test",40,12)
for y in range(12):r.grid[y]=["."]*40
for y in (9,10,11):r.grid[y]=["#"]*40
g.room=r
p=g.player;p.x=300;p.y=9*TILE-p.h;p.vx=p.vy=0;p.on_ground=True
g.inp.pressed_set.clear()
# Use native input for idle simulation; direct jbuf drives actual native jump.
p.jbuf=V.JUMP_BUFFER
p.update(1/60,g.inp,g)
assert p.stats["jumps"]>=1 and p.vy<0 and p.jbuf==0
p.atk=None
g.mode="title";g.draw()
out=Path("vortex-preview");out.mkdir(exist_ok=True)
pygame.image.save(g.screen,str(out/"title.png"))
pygame.quit()
