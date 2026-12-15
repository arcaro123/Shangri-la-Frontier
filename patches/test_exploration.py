"""Run real engine + deterministic generation checks for the exploration layer."""
import os
os.environ["SDL_VIDEODRIVER"]="dummy"
os.environ["SDL_AUDIODRIVER"]="dummy"
import pygame
from pathlib import Path
from deepcells.game import Game
from deepcells.levels import build_level,Gen
from deepcells.maze import build
from deepcells import exploration as ex, vortex_galleries as VG
from unittest.mock import patch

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
for seed in range(1,17):
    for level in range(8):
        r=build_level(level,seed)
        before=(tuple(r.spawns),r.portal,tuple(tuple(row) for row in r.grid))
        objects=ex.placements(r)
        assert len(objects)==5,(seed,level,objects)
        assert before==(tuple(r.spawns),r.portal,tuple(tuple(row) for row in r.grid))
print("128 generated maps: all puzzle objects fit; terrain, spawns and portals untouched.")
# Compare original and expanded maps, including stable spawns and routes.
vault_counts=[0]*8
for seed in range(1,17):
    for level in range(8):
        old=build(Gen(level,seed))
        # Isolate the older vault-only contract. The new gallery geometry
        # and appended slots are independently compared in test_vortex_galleries.
        with patch.object(VG,'extend',side_effect=lambda r,s:r):
            new=build_level(level,seed)
        assert old.spawns==new.spawns and old.portal==new.portal and old.boss_keys==new.boss_keys
        assert old.layout_edges==new.layout_edges and old.start==new.start and old.arenas==new.arenas
        vault=new.mystery_vault
        delta={(x,y) for y in range(old.h) for x in range(old.w) if old.grid[y][x]!=new.grid[y][x]}
        if vault:
            vault_counts[level]+=1
            assert delta and all(old.grid[y][x]=="#" and new.grid[y][x]=="." and vault["bounds"].collidepoint(x,y) for x,y in delta)
            assert all(new.tile(tx,vault["floor"])=="#" for tx in vault["cols"])
        else:assert not delta
assert all(vault_counts),vault_counts
print("128 map comparisons: safe optional vaults by biome",vault_counts)
original=pygame.display.set_mode
pygame.display.set_mode=lambda size,flags=0,*a,**kw:original(size,0)
g=Game()
pygame.display.set_mode=original
g.meta["longquest"]={}
g.load_level(0);g.mode="play"
assert not ex.available(g)
out=Path("exploration-preview");out.mkdir(exist_ok=True)
def near(o):
    p=g.player;p.x=o["x"]-p.w/2;p.y=o["y"]-p.h;p.vx=p.vy=0
    g.update_camera(0,snap=True)
    assert ex.reachable(g,o),o
def capture(name):
    g.fade=0.;g.iris=None;g.door_anim=None;g.room_title_t=0.;g.shake=0.;g.punch=0.
    g.draw()
    sample=pygame.transform.scale(g.screen,(48,27))
    assert len({tuple(sample.get_at((x,y))) for x in range(4,44) for y in range(9,24)})>30,"blank world screenshot"
    pygame.image.save(g.screen,str(out/name))
for level in range(8):
    if level:g.load_level(level);g.mode="play"
    g.amb_active=None;g.room.active_doors.clear()
    objects=ex.placements(g.room)
    clue=objects[0]
    near(clue)
    g.room.update_lifts(g.player,0)
    ex.remember_discovery(g)
    assert len(ex.available(g))==4 and ex.state(g)["seen"]
    assert any(o==clue for _,kind,o in ex.candidates(g) if kind=="mystery")
    ex.activate(g,clue)
    assert ex.state(g)["read"]
    g.reveal_around()
    capture("mystery-%d.png"%level)
    for i in ex.MYSTERIES[level][3]:
        o=next(o for o in objects if o["number"]==i)
        near(o);ex.activate(g,o)
    assert ex.state(g)["done"]
    assert ex.return_spot(g.room,g.player) is not None
    near(objects[-1])
    capture("resolved-%d.png"%level)
    ex.activate(g,objects[-1]);p=g.player
    assert g.room.ground_px(p.cx,p.y+p.h+1)
assert len(ex.archive(g.meta)["records"])==8
# Real engine: activate each guardian only from its vault, retreat without a
# reward, re-activate, simulate a defeat through the normal death callback.
for level in ex.GUARDIANS:
    for seed in range(1,17):
        g.seed=seed;g.load_level(level);g.mode="play"
        if g.room.mystery_vault:break
    assert g.room.mystery_vault
    g.room.secrets[0]["found"]=True
    g.amb_active=None;g.room.active_doors.clear()
    ex.state(g)["done"]=True
    altar=g.room.mystery_vault["altar"];near(altar)
    before=g.meta["fragments"];bosses=set(g.bosses);keys=set(g.room.boss_keys)
    ex.activate(g,altar);e=ex.guardian(g)
    assert e is not None and not e.boss and not g.room.active_doors
    capture("guardian-%d.png"%level)
    p=g.player;p.x,p.y=g.room.start[0]-p.w/2,g.room.start[1]-p.h
    ex.guardian_tick(g);assert ex.guardian(g) is None and g.meta["fragments"]==before
    near(altar);ex.activate(g,altar);e=ex.guardian(g);assert e is not None
    e.dead=True;g.on_enemy_dead(e)
    assert g.meta["fragments"]==before+2 and set(g.bosses)==bosses and set(g.room.boss_keys)==keys
    assert not ex.guardian_reward(g,level) and g.meta["fragments"]==before+2
    assert level in ex.archive(g.meta)["guardians"]
print("Three optional guardians: voluntary start, safe retreat, unique reward, unchanged boss progression.")
g.mode="journal";g.journal_tab=2;g.draw()
pygame.image.save(g.screen,str(out/"journal.png"))
g.mode="play";g.save();assert g.load_save()
assert ex.state(g)["done"] and len(ex.archive(g.meta)["records"])==8
assert any(s["found"] for s in g.room.secrets)
assert ex.state(g)["seen"] and ex.state(g)["read"]
pygame.quit()
print("Real game: all eight mysteries, hidden prompts, safe return, journal and saved puzzle state.")
