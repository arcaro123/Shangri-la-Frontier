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
from deepcells.bosses import DragonBoss,KingBoss,KnightBoss
from deepcells import minibosses as M,sprites as SPR
with tempfile.TemporaryDirectory() as d:
    p=Path(d)/"savegame_arquitectura.json"
    base=dict(seed=42,run_id="a",weapons=["espasa","arc"],skills=["gel","cura"],max_hp=100,max_flasks=3,cells=20,cur=0,dmg_lvl=0,collected=[],killed=[],bosses=[],bench=[0,32,64],playtime=0)
    P.write_json(p,dict(base,value=1));P.write_json(p,dict(base,value=2))
    p.write_text("{",encoding="utf-8")
    assert P.read_json(p)["value"]==1
    p.write_text('{"seed":42}',encoding="utf-8")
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
classes=(KnightBoss,M.CapitaBoss,M.GolemBoss,M.SpiderQueen,M.GhostBoss,M.BlackKnight,M.ArchMage)
signatures=set()
for cls in classes:
    b=cls(450,400,(1,1));b.arena=(0,900)
    target=SimpleNamespace(cx=500,cy=370)
    positions=B.zones(b,target,2)
    assert positions and all(48<=x<=852 and y==400 for x,y,w in positions)
    assert sum(2*w for x,y,w in positions)<.63*804
    signatures.add(tuple(positions))
    assert B.zones(b,target,3,1)
assert len(signatures)==len(classes)
# Native pick() must respect special ownership, including chained pulses.
for cls in classes:
    b=cls(450,400,(1,1));b.arena=(0,900);b.g=g;b.awake=True
    b.hp=b.max_hp*.2;b.script=None
    for warning,rest,chain in ((.6,0.,0),(0.,1.2,0),(0.,0.,1)):
        b._special=dict(phase=b.phase(),warning=warning,rest=rest,chain=chain)
        assert B.special_busy(b)
        b.pick();assert b.script is None
    b._special=dict(phase=b.phase(),warning=0.,rest=0.,chain=0)
    assert not B.special_busy(b)
    b.pick();assert b.script is not None,cls.__name__
# Render special, chain and recovery indicators using real boss instances.
for cls in classes:
    b=cls(450,400,(1,1));b.arena=(0,900);b.g=g;b.awake=True
    b.hp=b.max_hp*.2;b.script=None
    for name,warning,rest,chain in (("prepare",.6,0.,0),("chain",0.,0.,1),("recover",0.,1.2,0)):
        b._special=dict(phase=b.phase(),warning=warning,rest=rest,chain=chain,pulse=1.)
        assert B.combat_status(b)
        s=pygame.Surface((480,240));s.fill((22,28,40))
        b.draw(s,(b.cx-240,b.y-80))
        pygame.image.save(s,str(out/(cls.__name__+"-"+name+".png")))
    b.dead=True
    assert B.combat_status(b) is None
landmarks={pygame.image.tostring(BI.landmark(theme,0),"RGBA") for theme in BI.THEME_KEYS}
assert len(landmarks)==8
from deepcells import sound
lengths=json.loads(Path("assets/native_audio_lengths.json").read_text())
assert all(.5<lengths["audio/biome_"+theme+".ogg"]<1.1 and "biome_"+theme in sound.EVENT_GROUP for theme in BI.THEME_KEYS)
assert len({Path("assets/audio/biome_"+theme+".ogg").read_bytes() for theme in BI.THEME_KEYS})==8
assert SPR._xf.budget==16*1024*1024
for i in range(150):SPR.xform(pygame.Surface((32,32)),1.0,1.0,i*2)
assert SPR._xf.bytes<=SPR._xf.budget
# Measure actual step (update, events, audio, drawing, flip), not only draw.
metrics=[]
for level in range(8):
    g.load_level(level);g.mode="play";g.fade=0.;g.iris=None
    g.update_camera(0,snap=True)
    for quality in (0,1,2):
        g._perf_level=quality;g._web_low_detail=quality>0
        g.draw()
        times=[];steps=[]
        for _ in range(20):
            start=time.perf_counter();g.draw();times.append((time.perf_counter()-start)*1000)
        for _ in range(20):
            start=time.perf_counter();g.step(1/60);steps.append((time.perf_counter()-start)*1000)
        times.sort();steps.sort()
        metrics.append({"level":level,"quality":quality,"median_draw_ms":round((times[9]+times[10])/2,3),"p95_draw_ms":round(times[18],3),"median_step_ms":round((steps[9]+steps[10])/2,3),"p95_step_ms":round(steps[18],3),"entities":len(g.enemies)})
    g._perf_level=0;g._web_low_detail=False;g.draw()
    pygame.image.save(g.screen,str(out/("bioma-%d.png"%level)))
    matches=[(x,roof,floor,theme) for x,roof,floor,theme,kind in getattr(g.room,"_wall_details",()) if theme in BI.THEME_KEYS and floor-roof>=160]
    if matches:
        x,roof,floor,theme=matches[len(matches)//2]
        g.player.x=x-g.player.w/2;g.player.y=floor-g.player.h
        g.update_camera(0,snap=True);g.fade=0.;g.iris=None
        g.draw();pygame.image.save(g.screen,str(out/("landmark-%d.png"%level)))
(out/"draw-benchmark.json").write_text(json.dumps(metrics,indent=2))
print("Recovery incl semantic corruption, seven distinct phase patterns, eight unique landmark and audio designs; 480 draw + 480 full-step native samples (not browser FPS).")
pygame.quit()
