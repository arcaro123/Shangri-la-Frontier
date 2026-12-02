"""Exercise the actual title menu using the logical pointer and the real Input."""
import os
os.environ["SDL_VIDEODRIVER"]="dummy"
os.environ["SDL_AUDIODRIVER"]="dummy"
from types import SimpleNamespace
import pygame
pygame.init()
pygame.display.set_mode((960,540))
from deepcells.game import Game, Input
from deepcells import browser_pointer as pointer
g=Game.__new__(Game)
g.mode="title";g.menu_sel=0;g.prev_mouse=(-1,-1)
g.inp=Input()
g.sfx=SimpleNamespace(play=lambda *args:None)
g.opts={"vol":1.,"music":.5}
g.item_enabled=lambda action:True
# Test actual menu selection by hover. Avoid triggering game state transitions.
pygame.mouse.get_pos=pointer.position
pointer._active=True
r=g.menu_rects(3)[1]
pointer._xy=(r[0]+r[2]//2,r[1]+r[3]//2)
g.update_menu(0.)
assert g.menu_sel==1
pointer._pressed=1
pointer.feed(g.inp)
assert g.inp.pressed("attack")
g.update_menu(0.)
assert g.mode=="options" and g.back_mode=="title", "Click did not open Options"
g.inp.clear()
pointer._pressed=4
pointer.feed(g.inp)
assert g.inp.pressed("attack2")
# Browser did not provide a button event; native SDL fallback remains available.
pointer._pressed=0;pointer._last_click.clear()
evt=pygame.event.Event(pygame.MOUSEBUTTONDOWN,button=1,pos=pointer._xy)
g.inp.clear();g.inp.feed(evt)
assert g.inp.pressed("attack")
pygame.quit()
print("Actual Game.update_menu and Input mouse paths passed.")
