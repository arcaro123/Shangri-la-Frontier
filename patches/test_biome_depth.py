"""Actual render smoke test for eight level IDs and all eight new theme atlases."""
import os,hashlib,time
os.environ["SDL_VIDEODRIVER"]="dummy";os.environ["SDL_AUDIODRIVER"]="dummy"
import pygame
from pathlib import Path
pygame.init();pygame.display.set_mode((960,540))
from deepcells.game import Game
from deepcells import biome_depth
from deepcells.levels import LEVELS
old=pygame.display.set_mode
pygame.display.set_mode=lambda size,flags=0,*a,**kw:old(size,0)
g=Game();pygame.display.set_mode=old
out=Path("biome-depth-preview");out.mkdir(exist_ok=True)
for theme in sorted(biome_depth.THEME_KEYS):
    imgs=[pygame.image.load(str(Path("assets/biome_depth")/f"{theme}_{layer}.png")) for layer in ("far","mid","near")]
    assert all(im.get_size()==(1792,480) for im in imgs)
    assert imgs[1].get_bounding_rect().width>100
    assert biome_depth.platform(theme,0).get_bounding_rect().height<=12
for n in range(len(LEVELS)):
    g.seed=1804;g.load_level(n);g.mode="play"
    r=g.room
    before=hashlib.sha256(str(r.grid).encode()).hexdigest()
    g.fade=0.;g.room_title_t=0.;g.shake=0.;g.punch=0.
    # Choose a genuine chamber in this level, rather than a synthetic screen.
    profiles=[p for p in getattr(r,"chamber_profiles",[]) if p[0] in ("cavern","boss","fight","ambush","gallery","start") and p[-1] in biome_depth.THEME_KEYS]
    if profiles:
        kind,cols,fs,cs,th=max(profiles,key=lambda p:len(p[1]))
        i=len(cols)//2
        g.player.x=cols[i]*32+16-g.player.w/2;g.player.y=fs[i]*32-g.player.h
    g.update_camera(0,snap=True)
    g.draw()
    pygame.image.save(g.screen,str(out/f"bioma-{n}.png"))
    assert hashlib.sha256(str(r.grid).encode()).hexdigest()==before
pygame.quit()
print("Eight actual level renders and unchanged collision grids verified.")
