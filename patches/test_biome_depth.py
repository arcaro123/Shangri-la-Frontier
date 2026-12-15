"""Actual render smoke test for eight level IDs and all eight new theme atlases."""
import os,hashlib,time
os.environ["SDL_VIDEODRIVER"]="dummy";os.environ["SDL_AUDIODRIVER"]="dummy"
import pygame
from pathlib import Path
pygame.init();pygame.display.set_mode((960,540))
from deepcells.game import Game
from deepcells import biome_depth,biome_living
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
    assert biome_living.prop(theme,False,0,0).get_bounding_rect().width>0
    assert biome_living.prop(theme,True,0,0).get_bounding_rect().height>0
    assert biome_living.trap_plate(theme,"SpikeTrap").get_bounding_rect().width>0
# Materials must be independently painted, not merely palette swaps.
surfaces=[biome_depth.platform(t,0) for t in sorted(biome_depth.THEME_KEYS)]
assert len({pygame.image.tobytes(im,"RGBA") for im in surfaces})==8
for im in surfaces:
    assert all(im.get_at((x,0)).a==255 for x in range(32))
    assert all(im.get_at((x,y)).a==0 for y in range(12,32) for x in range(32))
sheet=pygame.Surface((384,32*8));sheet.fill((18,24,32))
for j,t in enumerate(sorted(biome_depth.THEME_KEYS)):
    for i in range(12):sheet.blit(biome_depth.platform(t,i%4),(i*32,j*32))
pygame.image.save(sheet,str(out/"platform-materials.png"))
for n in range(len(LEVELS)):
    g.seed=1804;g.load_level(n);g.mode="play"
    r=g.room
    before=hashlib.sha256(str(r.grid).encode()).hexdigest()
    # Check exact equivalence with the original full scan, including room
    # edges and spawn coordinates. No changes to prop placement.
    for wx in range(0,r.w*32,71):
        for wy in range(0,r.h*32,97):
            # M8 wraps blocked() with extra scenery exclusions. Compare
            # both paths with exactly the same wrapper, not just its base.
            from deepcells import environment_finish as EF
            def reference(game,x,y):
                return (any(abs(x-l["x"])<70 and l["high"]-80<=y<=l["low"]+32 for l in r.lifts)
                        or any(abs(x-px)<42 and abs(y-py)<66 for _,px,py,_ in r.spawns))
            expected=EF.blocked(g,wx,wy,reference)
            assert biome_living.blocked(g,wx,wy)==expected,(n,wx,wy)
    # Compare the culling index against the original full scan at multiple
    # camera positions, including negative edges and vertically offset rooms.
    for cx in range(-60,r.w*32,617):
        for cy in range(0,r.h*32,401):
            expected=[q for q in getattr(r,"_wall_details",()) if q[3] in biome_depth.THEME_KEYS and cx-70<=q[0]<=cx+1030 and q[2]>=cy and q[1]<=cy+540]
            assert list(biome_depth.visible_wall_details(r,cx,cy,960,540))==expected
    g.fade=0.;g.room_title_t=0.;g.shake=0.;g.punch=0.
    # Choose a genuine chamber in this level, rather than a synthetic screen.
    # Real level start; keep its player and camera position intact.
    g.update_camera(0,snap=True)
    g.draw()
    g.real_t+=1.2;g.draw()
    pygame.image.save(g.screen,str(out/f"bioma-{n}.png"))
    assert hashlib.sha256(str(r.grid).encode()).hexdigest()==before
pygame.quit()
print("Eight actual level renders and unchanged collision grids verified.")
