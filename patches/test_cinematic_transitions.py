"""N7 actual HUD and cinematic rendering, lifecycle and regression."""
import os
os.environ["SDL_VIDEODRIVER"]="dummy";os.environ["SDL_AUDIODRIVER"]="dummy"
from pathlib import Path
import pygame
from deepcells.game import Game
from deepcells import cinematic_transitions as N,guardian_challenges as C,rare_landmarks as L,expedition_features as EF,chronicle
old=pygame.display.set_mode
pygame.display.set_mode=lambda size,flags=0,*a,**kw:old(size,0)
g=Game();pygame.display.set_mode=old
out=Path("n7-preview");out.mkdir(exist_ok=True)
g.meta["chronicle"]["progress"]["biome"]=[]
for n in range(8):
    g.load_level(n);g.mode="play";g.fade=0.;g.iris=None
    assert g._n7_first_region==n
    g.room_title_t=2.9
    g.boss_title=("",0.)
    g.draw()
    pygame.image.save(g.screen,str(out/f"regio-{n}.png"))
    bounds=N.titles(g)
    assert bounds and all(250<=b.left and b.right<=710 for b in bounds),bounds
    g.load_level(n);assert g._n7_first_region is None
# Actual guardian activation in fixed arenas, not fabricated titles.
g.load_hub();g.mode="pause"
for key,*_ in C.roster():g.meta["bestiary"][key]={"seen":True,"kills":1,"variants":["Guardià"]}
C.open_menu(g)
for i,(key,*_) in enumerate(C.roster()):
    assert C.start(g,i)
    g.fade=0.;g.iris=None
    for _ in range(75):g.update(1/60)
    assert g.boss is g._n4_boss and g.boss_title[1]>0
    g.draw();pygame.image.save(g.screen,str(out/(key+"-intro.png")))
    bounds=N.titles(g)
    assert bounds and all(250<=b.left and b.right<=710 and b.bottom<=155 for b in bounds),bounds
    C.finish(g,"abandon")
# A genuinely generated landmark: first restore starts a memory, failed or
# already restored interactions do not. Existing rewards are not duplicated.
L.memory(g.meta)["restored"]=[]
found={}
for seed in range(256):
    p=L.plan(seed)
    if p is None:continue
    k,n=p
    if k in found:continue
    g.seed=seed;g.expedition_state={};g.load_level(n);g.mode="play"
    site=next((o for o in g.expedition_objects if o["kind"]==k),None)
    if site is None:continue
    found[k]=seed
    g.player.x=site["x"]-g.player.w/2;g.player.y=site["y"]-g.player.h
    g.update_camera(0,snap=True);g.fade=0.;g.iris=None;g.enemies=[]
    EF.activate(g,site);g.player.cells=0;EF.event_resolve(g,1)
    assert g.mode=="expedition_event" and k not in L.memory(g.meta)["restored"]
    g.player.cells=100;before=g.meta["fragments"]
    EF.event_resolve(g,1)
    assert g.mode=="n7_memory" and g.meta["fragments"]==before+1
    p0=(g.player.x,g.player.y,g.player.hp,g.player.cells,g.playtime)
    for _ in range(30):g.update(1/60)
    g.draw();pygame.image.save(g.screen,str(out/(k+"-record.png")))
    assert (g.player.x,g.player.y,g.player.hp,g.player.cells,g.playtime)==p0
    if len(found)%2:
        g.inp.pressed_set={"pause"};g.update(1/60)
    else:
        for _ in range(260):g.update(1/60)
    assert g.mode=="play" and g._n7_memory is None
    EF.status(g,site)["done"]=False;EF.activate(g,site);EF.event_resolve(g,1)
    assert g.mode=="expedition_event" and g.meta["fragments"]==before+1
    EF.event_resolve(g,2)
    if len(found)==4:break
assert len(found)==4,found
pygame.quit()
print("N7: eight first-entry banners, all seven guardian intros, four natural restoration scenes, no clipped titles, skip/timeout and unchanged campaign resources.")
