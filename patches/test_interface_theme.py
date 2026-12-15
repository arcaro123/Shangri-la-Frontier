"""N8: inspect actual screens, stable pointer hitboxes and text bounds."""
import os
os.environ["SDL_VIDEODRIVER"]="dummy";os.environ["SDL_AUDIODRIVER"]="dummy"
import pygame
from pathlib import Path
from deepcells.game import Game
from deepcells import interface_theme as U,bestiary as B,guardian_challenges as C,tree_ui as T,chronicle_ui as J,release_polish as RP
old=pygame.display.set_mode
pygame.display.set_mode=lambda size,flags=0,*a,**kw:old(size,0)
g=Game();pygame.display.set_mode=old
out=Path("n8-preview");out.mkdir(exist_ok=True)
def shot(name):
    g.draw()
    assert g.screen.get_size()==(960,540)
    pygame.image.save(g.screen,str(out/(name+".png")))
font=B.font(20)
assert U.fit("Arquer",font,180)=="Arquer"
assert font.size(U.fit("Una denominació molt llarga "*15,font,150))[0]<=150
rows=U.wrapped("Un text de moltes paraules "*20,font,170,2)
assert len(rows)==2 and all(font.size(r)[0]<=170 for r in rows)
shot("portada")
g.load_hub();g.mode="pause";g.fade=0.;g.iris=None
shot("pausa")
for i in range(len(g.menu_items())):
    x,y,w,h=g.menu_rects(len(g.menu_items()))[i]
    assert 0<=x<x+w<=960 and 0<=y<y+h<=540
g.mode="options";shot("opcions")
g.mode="armory";shot("armeria")
g.mode="play";T.open_tree(g,"forge");shot("forja")
g.mode="journal";g.journal_sel=0
oldmouse=pygame.mouse.get_pos
for i in range(4):
    pygame.mouse.get_pos=lambda i=i:(36+223*i+100,500)
    g.inp.pressed_set={"attack"};J.update(g)
    assert g.journal_tab==i
    g.inp.clear();shot("cronica-"+str(i))
pygame.mouse.get_pos=oldmouse
B.open_menu(g)
for i,(key,*_) in enumerate(B.DATA):
    g.meta["bestiary"][key]={"seen":True,"kills":1,"variants":["Habitual","Variant observada"],"field_m6":{"regions":list(range(8)),"roles":["idle","walk","attack","special"]}}
    g.bestiary_sel=i;g.draw()
    if key=="Archer":shot("bestiari")
g.mode="pause";C.open_menu(g)
for i,(key,*_) in enumerate(C.roster()):
    g._n4_select=i;g.draw()
shot("desafiaments")
g.load_level(0);g.mode="pause"
from deepcells import vortex_attunements as VA
g.expedition_state[VA.KEY]={"a":"valor","b":"ritme","c":"guarda"}
box=U.expedition_summary(g)
assert box is not None
assert all(not box.colliderect(pygame.Rect(r)) for r in g.menu_rects(len(g.menu_items())))
shot("pausa-ressonancies")
g.expedition_state[VA.KEY]={}
assert U.expedition_summary(g) is None
g.mode="dead";g.dead_t=2.;shot("resultats")
assert U.panel.cache_info().currsize<=40
pygame.quit()
print("N8: actual title, pause, settings, armory, forge, four clickable journal tabs, full bestiary and challenge menu, results, bounded text and cache.")
