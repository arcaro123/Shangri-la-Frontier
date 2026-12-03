import os,hashlib
os.environ["SDL_VIDEODRIVER"]="dummy";os.environ["SDL_AUDIODRIVER"]="dummy"
import pygame
from types import SimpleNamespace
pygame.init();pygame.display.set_mode((960,540))
from deepcells.game import Game
from deepcells.levels import LEVELS
from deepcells import biome_dynamic as D
old=pygame.display.set_mode
pygame.display.set_mode=lambda size,flags=0,*a,**kw:old(size,0)
g=Game();pygame.display.set_mode=old
from pathlib import Path
out=Path("biome-dynamic-preview");out.mkdir(exist_ok=True)
count=0
for n in range(len(LEVELS)):
    g.seed=1804;g.load_level(n);g.mode="play"
    before=hashlib.sha256(str(g.room.grid).encode()).hexdigest()
    ss=D.sites(g)
    assert len(ss)<=2
    assert [(o["x"],o["y"]) for o in ss]==[(o["x"],o["y"]) for o in D.generate(g)]
    for o in ss:
        count+=1
        assert D.eligible(g,int(o["x"]//32),int(o["y"]//32))
        g.player.x=o["x"]-g.player.w/2;g.player.y=o["y"]-g.player.h
        g.player.roll_t=0;g.boss=None;g.amb_active=None
        o["phase"]="warning";o["t"]=.1
        D.tick(g,.2);assert o["phase"]=="active"
        assert g.player._biome_move_factor<1.
        g.fade=0.;g.room_title_t=0.;g.shake=0.;g.punch=0.
        g.update_camera(0,snap=True);g.draw()
        pygame.image.save(g.screen,str(out/f"bioma-{n}-{o['theme']}-active.png"))
        o["t"]=.1
        # Stay just outside reward pickup range for the open preview.
        g.player.x+=50;D.tick(g,.2);assert o["phase"]=="open"
        g.draw();pygame.image.save(g.screen,str(out/f"bioma-{n}-{o['theme']}-open.png"))
        # Exactly one reward in the encounter even after the next cycle.
        g.player.x=o["x"]-g.player.w/2
        g.save_meta=lambda:None
        g.meta.setdefault("biome_cache_claims",{}).pop(o["key"],None);o["claimed"]=False
        before_pickups=len(g.pickups)
        D.tick(g,.01);assert o["claimed"] and len(g.pickups)==before_pickups+1
        D.tick(g,.01);assert len(g.pickups)==before_pickups+1
        g.boss=SimpleNamespace(dead=False)
        D.tick(g,.01);assert g.player._biome_move_factor==1.
        g.boss=None
    assert hashlib.sha256(str(g.room.grid).encode()).hexdigest()==before
assert count>=len(LEVELS),count
pygame.quit()
print("Dynamic biomes:",count,"sites; deterministic placement, phase cycles, one-time reward and boss exclusion passed.")
