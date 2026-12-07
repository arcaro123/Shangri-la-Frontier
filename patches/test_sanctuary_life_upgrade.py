import os
os.environ["SDL_VIDEODRIVER"]="dummy";os.environ["SDL_AUDIODRIVER"]="dummy"
from pathlib import Path
import pygame
from deepcells.game import Game
from deepcells import sanctuary_life_upgrade as L,sanctuary as HOME,narrative as N,npc_life
old=pygame.display.set_mode
pygame.display.set_mode=lambda size,flags=0,*a,**kw:old(size,0)
g=Game();pygame.display.set_mode=old
out=Path("m3-preview");out.mkdir(exist_ok=True)
g.meta["npc_events"]=["hall:1","hall:2","hall:3"]
for key in L.JOBS:
    g.meta["npc_memory"].setdefault(key,{})["trust"]=6
    if key in ("ves","sira","tarek"):g.meta["npc_memory"][key]["settled"]=True
for stage in range(4):
    g.meta["restoration"]=stage;g.load_hub();g.mode="play"
    before=set(k for k,x,y in g.npcs)
    assert {"iora","bram","neri","forge","paths"}<=before
    for key,actor in g.residents.items():
        for cycle in (0,4,8,12,17):
            target,duty=L.schedule(g,key,actor,cycle,actor["home"])
            assert actor["bounds"][0]<=target<=actor["bounds"][1]
    if stage==3:
        for i in range(6):
            g.npc_meeting=None
            g.npcs=[(k,*HOME.SLOTS[k]) if k in HOME.SLOTS else (k,x,y) for k,x,y in g.npcs]
            L.place(g)
            assert g.npc_meeting
            token=g.npc_meeting["token"];assert token not in g.meta["npc_events"]
            people=[(x,y) for k,x,y in g.npcs if k in g.npc_meeting["keys"]]
            g.player.x=sum(x for x,y in people)/2-g.player.w/2;g.player.y=people[0][1]-g.player.h
            for _ in range(100):npc_life.tick_meeting(g,.1)
            assert g.npc_meeting["done"] and token in g.meta["npc_events"]
        g.npc_meeting=None;L.place(g);assert not g.npc_meeting
    g.npc_meeting=None;g.fade=0.;g.iris=None
    for choice in ("share","preserve"):
        N.state(g.meta)["choices"]={k:choice for k in ("mapes","refugi","arxiu","fonts","jurament")}
        for kind,x,floor,key in HOME.BAYS:
            if kind not in ("map","hall","archive","garden","guard"):continue
            g.player.x=x*32+16-g.player.w/2;g.player.y=floor*32-g.player.h
            g.update_camera(0,snap=True);g.room_title_t=0.
            g.draw()
            if stage in (0,3):pygame.image.save(g.screen,str(out/f"{stage}-{kind}-{choice}.png"))
    assert set(k for k,x,y in g.npcs)==before
from deepcells import sprites as SPR
g.in_hub=True
for kind,(minimum,mission) in L.THRESHOLDS.items():
    for stage in range(4):
        N.state(g.meta)["choices"]={}
        native=SPR.load(f"sanctuary/{kind}_{stage}.png")
        assert L.room_panel(g,kind,stage) is native
        N.state(g.meta)["choices"][mission]="share";a=L.room_panel(g,kind,stage)
        N.state(g.meta)["choices"][mission]="preserve";b=L.room_panel(g,kind,stage)
        assert a.get_size()==b.get_size()==native.get_size()==(404,240)
        if stage<minimum:assert a is b is native
        else:assert pygame.image.tobytes(a,"RGBA")!=pygame.image.tobytes(b,"RGBA")
    N.state(g.meta)["choices"][mission]="share"
    assert L.room_panel(g,kind,3).get_size()==(404,240)
pygame.quit()
print("M3: four restoration stages, resident patrol bounds, six contextual meetings completed once, five native choice-dependent room panels, original services retained.")
