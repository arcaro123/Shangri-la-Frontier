"""Regression checks for boss pacing, biome symbols and save recovery."""
import os
os.environ["SDL_VIDEODRIVER"]="dummy"
os.environ["SDL_AUDIODRIVER"]="dummy"
import tempfile,time,json
from pathlib import Path
from types import SimpleNamespace
import pygame
from deepcells.game import Game
from deepcells import boss_identity as B,biome_identity as BI,persistence as P,release_polish as RP
from deepcells.bosses import DragonBoss
with tempfile.TemporaryDirectory() as d:
    p=Path(d)/"savegame_arquitectura.json"
    P.write_json(p,{"run_id":"a","value":1});P.write_json(p,{"run_id":"a","value":2})
    p.write_text("{",encoding="utf-8")
    assert P.read_json(p)["value"]==1
    P.remove_save(p)
    assert not p.exists() and not p.with_name(p.name+".previous").exists()
    p=Path(d)/"meta.json"
    P.write_json(p,{"fragments":3});P.write_json(p,{"fragments":5})
    p.write_text("[]",encoding="utf-8")
    assert P.read_json(p)["fragments"]==3
assert RP.quality(SimpleNamespace(opts={"quality":"medium"}),2)==1
b=DragonBoss(200,350,(0,1))
def attack():
    b.tele=.2
    yield .2
    yield lambda:True
    b.tele=0
    yield .1
steps=B.readable(b,attack())
assert next(steps)>=.58 and b.tele>=.58
assert callable(next(steps)) and next(steps)==.1
pygame.init()
original=pygame.display.set_mode
pygame.display.set_mode=lambda size,flags=0,*a,**kw:original(size,0)
g=Game();pygame.display.set_mode=original
out=Path("integrated-preview");out.mkdir(exist_ok=True)
images=set()
for theme in BI.THEME_KEYS:
    s=pygame.Surface((64,64),pygame.SRCALPHA)
    BI.seal(s,32,32,theme,1.5)
    images.add(pygame.image.tostring(s,"RGBA"))
assert len(images)==8
metrics=[]
for level in range(8):
    g.load_level(level);g.mode="play";g.fade=0.;g.iris=None
    g.update_camera(0,snap=True)
    for quality in (0,1,2):
        g._perf_level=quality;g._web_low_detail=quality>0
        g.draw()
        times=[]
        for _ in range(20):
            start=time.perf_counter();g.draw();times.append((time.perf_counter()-start)*1000)
        times.sort()
        metrics.append({"level":level,"quality":quality,"median_draw_ms":round((times[9]+times[10])/2,3),"p95_draw_ms":round(times[18],3),"entities":len(g.enemies)})
    g._perf_level=0;g._web_low_detail=False;g.draw()
    pygame.image.save(g.screen,str(out/("bioma-%d.png"%level)))
(out/"draw-benchmark.json").write_text(json.dumps(metrics,indent=2))
print("Recovery, medium quality, boss tell timing, 8 unique seals; 480 native draw samples (not browser FPS).")
pygame.quit()
