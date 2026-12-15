"""Real engine encounter scheduling and resolution regression tests."""
import os
os.environ["SDL_VIDEODRIVER"]="dummy"
os.environ["SDL_AUDIODRIVER"]="dummy"
import pygame,random
from pathlib import Path
from deepcells.game import Game
from deepcells import expedition_features as EF, encounter_context as C
from deepcells.levels import build_level
from deepcells import vortex_attunements as VA

for level in range(8):
    for seed in range(20):
        k=C.choose(random.Random(seed),level,["merchant","market","altar"],[],[])
        assert k not in ("merchant","market","altar")
original=pygame.display.set_mode
pygame.display.set_mode=lambda size,flags=0,*a,**kw:original(size,0)
g=Game()
pygame.display.set_mode=original
g.meta["longquest"]={}
g.seed=761
g.expedition_state={}
for level in range(8):
    g.load_level(level);g.mode="play"
    ambient=[o for o in EF.objects(g) if o["effect"]!="event"]
    events=[o for o in EF.objects(g) if o["effect"]=="event" and o["kind"]!=VA.KIND]
    altars=[o for o in EF.objects(g) if o["kind"]==VA.KIND]
    expected=VA.gallery_object(g)
    assert altars==([expected] if expected else [])
    assert len(events)<=2
    assert len({o["kind"] for o in events})==len(events)
    assert all(o in EF.candidates(g.room) or (o["x"],o["y"]) in EF.candidates(g.room) for o in events)
    snapshot=[dict(o) for o in EF.objects(g)]
    EF.prepare(g)
    assert EF.objects(g)==snapshot
    assert [o for o in EF.objects(g) if o["effect"]!="event"]==ambient
out=Path("encounter-preview");out.mkdir(exist_ok=True)
g.load_level(1);g.mode="play"
g.expedition_state.pop("pending_missing",None)
o=dict(key="missing:99",kind="missing",name="Mercader desaparegut",effect="event",x=g.player.cx,y=g.player.y+g.player.h)
EF.activate(g,o);g.fade=0.;g.iris=None
g.draw();pygame.image.save(g.screen,str(out/"missing.png"))
EF.event_resolve(g,1)
assert g.expedition_state["pending_missing"] and EF.status(g,o)["done"]
assert C.memory(g.meta)["choices"][-1]["kind"]=="missing"
# A second unresolved delivery cannot replace the first or generate free rewards.
o2=dict(o,key="missing:98")
EF.activate(g,o2);EF.event_resolve(g,1)
assert not EF.status(g,o2).get("done") and g.event_notice
EF.event_resolve(g,2)
assert not EF.status(g,o2).get("done")
before=g.player.cells;EF.refuge_reward(g)
assert g.player.cells==before+25 and "missing" in C.memory(g.meta)["deliveries"]
EF.refuge_reward(g);assert g.player.cells==before+25
EF.activate(g,o2);g.draw();pygame.image.save(g.screen,str(out/"followup.png"))
assert C.text(g,o2)[0]=="Rastre d’una altra caravana"
EF.event_resolve(g,2)
assert len(EF.EVENTS)==12
for k in C.NEW_INDEX:
    assert k in EF.EVENT_INDEX
g.player.cells=0
o3=dict(o,key="spring:99",kind="spring")
EF.activate(g,o3);EF.event_resolve(g,1)
assert not EF.status(g,o3).get("done") and g.player.cells==0
g.player.cells=50;EF.event_resolve(g,1)
assert C.memory(g.meta)["spring_restored"] and g.player.cells==38
o4=dict(o3,key="spring:98")
g.player.hp=g.player.max_hp*.5;EF.activate(g,o4);EF.event_resolve(g,0)
assert abs(g.player.hp-g.player.max_hp*.75)<.001
o5=dict(o,key="memorial:99",kind="memorial")
EF.activate(g,o5);g.draw();pygame.image.save(g.screen,str(out/"memorial.png"))
EF.event_resolve(g,1)
assert g.level_no in C.memory(g.meta)["memorials"] and g.player.cells==28
o6=dict(o,key="memorial:98",kind="memorial")
EF.activate(g,o6);EF.event_resolve(g,1)
assert not EF.status(g,o6).get("done") and g.player.cells==28
EF.event_resolve(g,2)
o7=dict(o,key="cartographer:99",kind="cartographer")
EF.activate(g,o7);g.draw();pygame.image.save(g.screen,str(out/"cartographer.png"))
EF.event_resolve(g,1)
assert EF.status(g,o7)["done"] and g.player.cells==13
g.save();assert g.load_save()
assert C.memory(g.meta)["spring_restored"] and C.memory(g.meta)["memorials"]
assert "missing" in C.memory(g.meta)["deliveries"]
# Render all twelve menus using the real engine; verify distinct cached vignettes.
images=set()
for k,e in EF.EVENT_INDEX.items():
    event=dict(o,key=k+":preview",kind=k,name=e[1])
    EF.activate(g,event);g.fade=0.;g.iris=None
    g.draw()
    im=C.vignette(g.level_no,k)
    images.add(pygame.image.tostring(im,"RGB"))
    pygame.image.save(g.screen,str(out/("event-"+k+".png")))
    EF.event_resolve(g,2)
assert len(images)==12
assert C.vignette.cache_info().currsize<=24
# In-world scenery: force each encounter onto an original legal candidate and
# capture the actual world renderer. Verify no terrain/spawn/portal changes.
g.load_level(1);g.mode="play"
spots=EF.candidates(g.room)
assert spots
sx,sy=spots[len(spots)//2]
before=(tuple(tuple(row) for row in g.room.grid),tuple(g.room.spawns),g.room.portal)
ambient=[q for q in EF.objects(g) if q["effect"]!="event"]
stages=set()
for k,e in EF.EVENT_INDEX.items():
    event=dict(key=k+":stage",kind=k,name=e[1],effect="event",prop=e[5],x=sx,y=sy)
    g.expedition_objects=ambient+[event]
    p=g.player;p.x=sx-p.w/2;p.y=sy-p.h;p.vx=p.vy=0
    g.update_camera(0,snap=True);g.fade=0.;g.iris=None;g.door_anim=None;g.room_title_t=0.;g.shake=0.;g.punch=0.
    g.reveal_around();g.draw()
    pygame.image.save(g.screen,str(out/("world-"+k+".png")))
    im=C.stage(g.level_no,k)
    assert im.get_bounding_rect().w>100 and im.get_bounding_rect().h>70
    stages.add(pygame.image.tostring(im,"RGBA"))
    assert g.expedition_objects[-1]==event
    assert before==(tuple(tuple(row) for row in g.room.grid),tuple(g.room.spawns),g.room.portal)
assert len(stages)==12
assert C.stage.cache_info().currsize<=32
pygame.quit()
print("Contextual encounters: cooldown, deterministic revisits, explicit costs, one-time deliveries and persistent follow-up verified.")
