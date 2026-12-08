"""Real native render tests. Performance samples are not browser FPS."""
import os
os.environ["SDL_VIDEODRIVER"]="dummy";os.environ["SDL_AUDIODRIVER"]="dummy"
import json,time,statistics,random
from pathlib import Path
from types import SimpleNamespace
import pygame
from deepcells.game import Game
from deepcells import environment_finish as M,biome_living as BL,ambient_detail as AD
from deepcells.levels import build_level
from deepcells.settings import TILE
old=pygame.display.set_mode
pygame.display.set_mode=lambda size,flags=0,*a,**kw:old(size,0)
g=Game();pygame.display.set_mode=old
out=Path("m8-preview");out.mkdir(exist_ok=True)
assert BL.prop is M.native_prop and AD.ground is M.draw_water
# Exercise every theme, all original art options, exact footprints.
for theme in M.NATIVE:
    for hanging in (False,True):
        for v in range(3):
            for f in (0,2,4,6):
                im=M.native_prop(theme,hanging,v,f)
                assert im.get_size()==(48,64) and im.get_bounding_rect().w>0
                bb=im.get_bounding_rect()
                assert bb.w<=44 and bb.h<=64
assert M.native_prop.cache_info().currsize<=192
from deepcells import biome_identity as BI
for theme in M.NATIVE:
    for variant in range(3):
        im=BI.landmark(theme,variant)
        assert im.get_size()==(160,156) and im.get_bounding_rect().w>0
        # The alpha mask must have open, transparent background and textured
        # pixels; reject flat rectangular opaque plates.
        assert im.get_at((0,0)).a==0
        pixels=pygame.image.tobytes(im,"RGBA")
        assert len({pixels[i:i+3] for i in range(0,len(pixels),4) if pixels[i+3]})>100
    assert M.grade(theme,M.NATIVE[theme][0][0]).get_width()<=40
assert BI.landmark.cache_info().currsize<=24 and M.grade.cache_info().currsize<=64
for theme in M.WATER_THEMES:
    assert M.ripple(theme,20,5,0).get_at((10,0)).a<=65
# Clear column, solid ceiling, obstacle and secret checks on a real Room.
from deepcells.rooms import Room
r=Room("test","test",32,16)
for y in range(16):r.grid[y]=["."]*32
r.grid[12]=["#"]*32;r.grid[7]=["#"]*32
x,y=10*TILE+16,12*TILE
assert M.fall_origin(r,x,y,"coves")==8*TILE
r.grid[10][10]="="
assert M.fall_origin(r,x,y,"coves") is None
r.grid[10][10]="."
assert M.fall_origin(r,x,y,"mines") is None
for theme in M.WATER_THEMES:
    a=M.water_frame(theme,128,0);b=M.water_frame(theme,128,3)
    assert a.get_size()==b.get_size()==(12,128)
    assert pygame.image.tobytes(a,"RGBA")!=pygame.image.tobytes(b,"RGBA")
    assert a.get_bounding_rect().w<=10
# Check actual generated puddles; choose only natural columns, not staged art.
natural=[]
for level in (0,2,7):
    for seed in range(12):
        room=build_level(level,seed+300)
        for name,x,y,where,theme in room.decor:
            if name=="puddle" and where=="floor" and M.fall_origin(room,x,y,theme) is not None:
                natural.append((level,seed+300,x,y,theme));break
        else:continue
        break
metrics=[]
for level in range(8):
    g.seed=1804;g.load_level(level);g.mode="play"
    g.fade=0.;g.iris=None;g.room_title_t=0.
    # Position near a real decoration if one exists, no map edits.
    points=[o for o in g.room.decor if o[0] in M.NATIVE.get(o[4],((),()))[0] and o[3]=="floor"]
    if points:
        _,x,y,_,_=points[len(points)//2]
        g.player.x=x-g.player.w/2;g.player.y=y-g.player.h
    g.update_camera(0,snap=True)
    layout=tuple(tuple(row) for row in g.room.grid)
    for quality in (0,1,2):
        g._perf_level=quality;g._web_low_detail=quality==2
        g.draw()
        costs=[]
        for _ in range(20):
            start=time.perf_counter();g.real_t+=1/60;g.draw()
            costs.append((time.perf_counter()-start)*1000)
        costs.sort()
        metrics.append({"level":level,"quality":quality,"median_ms":round(statistics.median(costs),3),"p95_ms":round(costs[18],3)})
        if quality==0:pygame.image.save(g.screen,str(out/f"bioma-{level}.png"))
    assert layout==tuple(tuple(row) for row in g.room.grid)
    # Additional close view of real chamber detail; no artificial scene geometry.
    from deepcells import biome_identity as BI
    matches=[(x,roof,floor,theme) for x,roof,floor,theme,kind in getattr(g.room,"_wall_details",()) if theme in BI.THEME_KEYS and floor-roof>=160 and kind not in ("boss","ambush","secret","portal","exit") and (int(x)//32+int(floor)//32)%3!=1]
    if matches:
        x,roof,floor,theme=matches[len(matches)//2];g.player.x=x-g.player.w/2;g.player.y=floor-g.player.h
        g._perf_level=0;g._web_low_detail=False;g.update_camera(0,snap=True);g.draw()
        pygame.image.save(g.screen,str(out/f"detall-{level}.png"))
for level,seed,x,y,theme in natural:
    g.seed=seed;g.load_level(level);g.mode="play";g._perf_level=0;g._web_low_detail=False
    g.player.x=x-g.player.w/2;g.player.y=y-g.player.h;g.fade=0.;g.iris=None;g.room_title_t=0.
    g.update_camera(0,snap=True);g.draw()
    pygame.image.save(g.screen,str(out/f"aigua-{theme}.png"))
(out/"environment-metrics.json").write_text(json.dumps({"native_draw_samples":480,"natural_waterfall_candidates":natural,"metrics":metrics},indent=2))
assert M.water_frame.cache_info().currsize<=48
pygame.quit()
print("M8: original art clips, bounded caches, geometry and water masks, 480 native draw samples, natural waterfall candidates",len(natural))
