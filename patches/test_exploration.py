"""Run real engine + deterministic generation checks for the exploration layer."""
import os
os.environ["SDL_VIDEODRIVER"]="dummy"
os.environ["SDL_AUDIODRIVER"]="dummy"
import pygame
from pathlib import Path
from deepcells.game import Game
from deepcells.levels import build_level
from deepcells import exploration as ex

for level,m in enumerate(ex.MYSTERIES):
    rule,answer=m[2:4];steps=[]
    for i in answer:steps,done,wrong=ex.advance(rule,answer,steps,i)
    assert done and not wrong,(level,steps)
    if rule=="order":
        steps,done,wrong=ex.advance(rule,answer,[],(answer[0]+1)%3)
        assert not steps and not done and wrong
meta={"fragments":0}
for i in range(8):
    assert ex.complete(meta,i)[0]
    assert not ex.complete(meta,i)[0]
assert meta["fragments"]==11 and len(ex.archive(meta)["links"])==3
print("Eight puzzle solutions, retry behavior, unique rewards and three links verified.")
# Deterministic placements never modify collision geometry, portals or spawn indices.
for seed in range(1,9):
    for level in range(8):
        r=build_level(level,seed)
        before=(tuple(r.spawns),r.portal,tuple(tuple(row) for row in r.grid))
        objects=ex.placements(r)
        assert len(objects)==5,(seed,level,objects)
        assert before==(tuple(r.spawns),r.portal,tuple(tuple(row) for row in r.grid))
print("64 generated maps: all puzzle objects fit; terrain, spawns and portals untouched.")
original=pygame.display.set_mode
pygame.display.set_mode=lambda size,flags=0,*a,**kw:original(size,0)
g=Game()
pygame.display.set_mode=original
g.meta["longquest"]={}
g.load_level(0);g.mode="play"
assert not ex.available(g)
g.room.secrets[0]["found"]=True
assert len(ex.available(g))==4
out=Path("exploration-preview");out.mkdir(exist_ok=True)
for level in range(8):
    if level:g.load_level(level);g.mode="play";g.room.secrets[0]["found"]=True
    g.amb_active=None;g.room.active_doors.clear()
    objects=ex.placements(g.room)
    clue=objects[0]
    p=g.player;p.x=clue["x"]-p.w/2;p.y=clue["y"]-p.h
    g.update_camera(0,snap=True);ex.activate(g,clue);g.draw()
    pygame.image.save(g.screen,str(out/("mystery-%d.png"%level)))
    for i in ex.MYSTERIES[level][3]:
        o=next(o for o in objects if o["number"]==i)
        p.x=o["x"]-p.w/2;p.y=o["y"]-p.h
        ex.activate(g,o)
    assert ex.state(g)["done"]
    assert ex.return_spot(g.room,p) is not None
    ex.activate(g,objects[-1]);assert g.room.ground_px(p.cx,p.y+p.h+1)
assert len(ex.archive(g.meta)["records"])==8
g.mode="journal";g.journal_tab=2;g.draw()
pygame.image.save(g.screen,str(out/"journal.png"))
g.mode="play";g.save();assert g.load_save()
assert ex.state(g)["done"] and len(ex.archive(g.meta)["records"])==8
pygame.quit()
print("Real game: all eight mysteries, hidden prompts, safe return, journal and saved puzzle state.")
