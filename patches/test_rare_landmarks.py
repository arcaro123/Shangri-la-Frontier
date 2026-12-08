"""Real generation and renderer coverage. Rare placement may be skipped if no safe room."""
import os
os.environ["SDL_VIDEODRIVER"]="dummy";os.environ["SDL_AUDIODRIVER"]="dummy"
import json,random
from pathlib import Path
import pygame
from deepcells.game import Game
from deepcells import rare_landmarks as L, expedition_features as EF, chronicle_ui
from deepcells.levels import build_level
from types import SimpleNamespace
old=pygame.display.set_mode
pygame.display.set_mode=lambda size,flags=0,*a,**kw:old(size,0)
g=Game();pygame.display.set_mode=old
out=Path("m4-preview");out.mkdir(exist_ok=True)
counts={k:0 for k in L.KINDS}
proposals=0;selected={}
rng_state=random.getstate()
for seed in range(256):
    p=L.plan(seed)
    assert p==L.plan(seed)
    if p is None:continue
    proposals+=1;k,n=p
    assert n in L.SITES[k][1]
    room=build_level(n,seed)
    # Isolate scheduling geometry, then verify actual engine placements below.
    obj=SimpleNamespace(room=room,expedition_objects=EF.generate(room,seed,n),seed=seed,level_no=n,
        in_hub=False,in_sanct=False,expedition_state={})
    old_objects=list(obj.expedition_objects)
    L.prepare(obj)
    sites=[o for o in obj.expedition_objects if o["kind"] in L.SITES]
    assert len(sites)<=1 and obj.expedition_objects[:len(old_objects)]==old_objects
    if sites:
        o=sites[0];counts[k]+=1
        assert L.clearance(room,o["x"],o["y"])
        assert all(abs(o["x"]-a["x"])>300 or abs(o["y"]-a["y"])>190 for a in old_objects)
        selected.setdefault(k,(seed,n))
        obj.expedition_objects=list(old_objects);L.prepare(obj)
        assert obj.expedition_objects[-1]==o
assert random.getstate()==rng_state
assert 60<=proposals<=120
assert all(counts.values()),counts
# Natural sites in all four region pairs and the actual interaction/renderer.
for k,(seed,n) in selected.items():
    g.seed=seed;g.expedition_state={};g.load_level(n);g.mode="play"
    sites=[o for o in g.expedition_objects if o["kind"]==k]
    if not sites:
        # Contextual scheduler can choose different ordinary events; search
        # only naturally generated legal placements, never create a fake room.
        for attempt in range(seed+1,seed+256):
            if L.plan(attempt)!=(k,n):continue
            g.seed=attempt;g.expedition_state={};g.load_level(n)
            sites=[o for o in g.expedition_objects if o["kind"]==k]
            if sites:break
    assert sites,(k,n)
    o=sites[0]
    g.player.x=o["x"]-g.player.w/2;g.player.y=o["y"]-g.player.h
    g.fade=0.;g.iris=None;g.room_title_t=0.;g.update_camera(0,snap=True)
    g.draw();pygame.image.save(g.screen,str(out/(k+"-world.png")))
    # Activation is genuinely proximity- and sight-gated.
    g.player.x+=400;EF.activate(g,o);assert g.mode=="play"
    g.player.x=o["x"]-g.player.w/2
    EF.activate(g,o);assert g.mode=="expedition_event" and k in L.memory(g.meta)["visited"]
    g.draw();pygame.image.save(g.screen,str(out/(k+"-event.png")))
    # Insufficient currency is non-destructive; only one persistent reward.
    g.enemies=[]
    g.player.cells=0;old_frag=g.meta["fragments"];EF.event_resolve(g,1)
    assert g.meta["fragments"]==old_frag and not EF.status(g,o).get("done")
    assert g.event_notice=="No tens prou cel·les." and g.mode=="expedition_event"
    g.player.cells=100;EF.event_resolve(g,2);assert g.mode=="play"
    assert not EF.status(g,o).get("done")
    EF.activate(g,o);g.enemies=[];EF.event_resolve(g,1)
    assert k in L.memory(g.meta)["restored"] and g.meta["fragments"]==old_frag+1
    assert g.player.cells==100-L.SITES[k][6]
    if g.mode=="n7_memory":
        g.inp.pressed_set={"pause"};g.update(1/60);assert g.mode=="play"
    EF.event_resolve(g,1);assert g.meta["fragments"]==old_frag+1
    EF.status(g,o)["done"]=False;EF.activate(g,o);EF.event_resolve(g,1)
    assert g.meta["fragments"]==old_frag+1 and g.player.cells==100-L.SITES[k][6]
    EF.event_resolve(g,2);g.draw();pygame.image.save(g.screen,str(out/(k+"-restored.png")))
assert len(L.memory(g.meta)["restored"])==4
g.mode="journal";g.journal_tab=3;g.draw()
pygame.image.save(g.screen,str(out/"cronica.png"))
assert len({pygame.image.tobytes(L.architecture(k,False),"RGBA") for k in L.KINDS})==4
(out/"generation.json").write_text(json.dumps({"seeds":256,"proposals":proposals,"actual_sites":counts},indent=2))
print("M4: 256 deterministic seed plans; safe natural placements by landmark",counts,"persistent unique rewards and journal.")
pygame.quit()
