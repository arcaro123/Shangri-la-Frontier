"""N9 actual rendering, controlled geometry, performance and cache limits."""
import os
os.environ["SDL_VIDEODRIVER"]="dummy";os.environ["SDL_AUDIODRIVER"]="dummy"
import time,json,statistics,random
from pathlib import Path
from types import SimpleNamespace
import pygame
from deepcells.game import Game
from deepcells import environment_lighting as L
from deepcells.rooms import Room
from deepcells.settings import TILE
old=pygame.display.set_mode
pygame.display.set_mode=lambda size,flags=0,*a,**kw:old(size,0)
g=Game();pygame.display.set_mode=old
out=Path("n9-preview");out.mkdir(exist_ok=True)
room=Room("test","test",32,16)
for y in range(room.h):room.grid[y]=["."]*room.w
x,y=8*TILE+16,8*TILE+16
for yy in range(room.h):room.grid[yy][9]="#"
im=L.ray_mask(room,x,y,112,(245,175,105))
assert im.get_size()==(224,224)
open_side=sum(im.get_at((60,112))[:3]);closed_side=sum(im.get_at((164,112))[:3])
assert open_side>0 and closed_side<open_side*.35,(open_side,closed_side)
pygame.image.save(im,str(out/"ombra-prova-geometria.png"))
metrics=[]
g.opts["light"]=True;g.opts["bloom"]=True
for n in range(8):
    g.seed=1804;g.load_level(n);g.mode="play"
    g.fade=0.;g.iris=None;g.room_title_t=0.;g.boss_title=("",0.)
    # Use a natural light source in the real generated map.
    if g.room.torches:
        tx,ty=g.room.torches[len(g.room.torches)//2]
        spot=g.room.find_spot(tx*TILE+16,ty*TILE,g.player.w,g.player.h)
        if spot is not None:
            g.player.x,g.player.y=spot
    g.update_camera(0,snap=True)
    layout=tuple(tuple(row) for row in g.room.grid)
    p0=(g.player.x,g.player.y,g.player.hp)
    for reference in (True,False):
        g._n9_reference=reference;g._perf_level=0;g._web_low_detail=False
        for _ in range(20):g.draw()
        times=[]
        for _ in range(20):
            start=time.perf_counter();g.draw();times.append((time.perf_counter()-start)*1000)
        times.sort()
        metrics.append({"level":n,"mode":"reference_unoccluded" if reference else "N9_high","median_ms":round(statistics.median(times),3),"p95_ms":round(times[18],3),"masked":getattr(g,"_n9_drawn",0)})
        pygame.image.save(g.screen,str(out/f"{'abans' if reference else 'despres'}-{n}.png"))
    for q in (1,2):
        g._perf_level=q;g._web_low_detail=q==2
        g.draw();times=[]
        for _ in range(20):
            start=time.perf_counter();g.draw();times.append((time.perf_counter()-start)*1000)
        times.sort()
        assert g._n9_drawn<=L.BUDGET[q]
        metrics.append({"level":n,"mode":"N9_medium" if q==1 else "N9_low","median_ms":round(statistics.median(times),3),"p95_ms":round(times[18],3),"masked":g._n9_drawn})
    assert g._n9_cache.bytes<=L.CACHE_BYTES and len(g._n9_cache)<=40
    assert tuple(tuple(row) for row in g.room.grid)==layout
    assert (g.player.x,g.player.y,g.player.hp)==p0
    g.opts["light"]=False;g.draw();g.opts["light"]=True
assert any(m["masked"]>0 for m in metrics if m["mode"]=="N9_high")
(out/"metrics.json").write_text(json.dumps({"samples":640,"measure":"native draw ms; not browser FPS","metrics":metrics},indent=2))
pygame.quit()
print("N9: occluded wall test, eight real biomes, 640 native draw timings, quality budgets, bounded memory, lighting toggle, unchanged simulation.")
