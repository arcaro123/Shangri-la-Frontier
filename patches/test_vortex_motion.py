"""Unit tests for input arbitration, plus real game title capture."""
from types import SimpleNamespace as NS
from deepcells import vortex_motion as V

class Input:
    def __init__(self): self.pressed_set=set(); self.held_set=set()
    def pressed(self,k): return k in self.pressed_set
    def held(self,k): return k in self.held_set

def game():
    return NS(mode="play",door_anim=False,room=object(),real_t=1.,
              player=NS(dead=False,stun=0,roll_t=0,on_ground=False,vy=200),
              inp=Input())

def press(g):
    g.inp.pressed_set={"jump"}
    V.before(g)
def release(g,elapsed=.04):
    g.inp.pressed_set.clear()
    g.real_t+=elapsed

g=game();press(g);V.after(g);release(g)
g.player.on_ground=True;g.player.vy=0
V.before(g);assert g.inp.pressed("jump")
g.inp.pressed_set.clear();V.before(g);assert not g.inp.pressed("jump")
g=game();press(g);g.player.vy=-400;V.after(g);release(g)
g.player.on_ground=True;V.before(g);assert not g.inp.pressed("jump")
g=game();press(g);V.after(g);release(g,.13);g.player.on_ground=True
V.before(g);assert not g.inp.pressed("jump")
g=game();press(g);V.after(g);release(g);g.room=object();g.player.on_ground=True
V.before(g);assert not g.inp.pressed("jump")
g=game();press(g);V.after(g);release(g);g.inp.held_set.add("down")
V.before(g);g.inp.held_set.clear();g.player.on_ground=True
V.before(g);assert not g.inp.pressed("jump")
g=game();press(g);V.after(g);release(g);g.mode="pause";V.cancel_if_inactive(g)
g.mode="play";g.player.on_ground=True;V.before(g);assert not g.inp.pressed("jump")
print("Landing buffer: single use, native double jump, expiry, scope, drop and pause passed.")

import os
os.environ["SDL_VIDEODRIVER"]="dummy"
os.environ["SDL_AUDIODRIVER"]="dummy"
import pygame
from pathlib import Path
from deepcells.game import Game
old=pygame.display.set_mode
pygame.display.set_mode=lambda size,flags=0,*a,**kw:old(size,0)
g=Game()
pygame.display.set_mode=old
g.mode="title";g.draw()
out=Path("vortex-preview");out.mkdir(exist_ok=True)
pygame.image.save(g.screen,str(out/"title.png"))
pygame.quit()
