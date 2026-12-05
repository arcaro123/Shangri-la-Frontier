"""Real engine encounter scheduling and resolution regression tests."""
import os
os.environ["SDL_VIDEODRIVER"]="dummy"
os.environ["SDL_AUDIODRIVER"]="dummy"
import pygame,random
from pathlib import Path
from deepcells.game import Game
from deepcells import expedition_features as EF, encounter_context as C
from deepcells.levels import build_level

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
    events=[o for o in EF.objects(g) if o["effect"]=="event"]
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
g.save();assert g.load_save()
assert "missing" in C.memory(g.meta)["deliveries"]
pygame.quit()
print("Contextual encounters: cooldown, deterministic revisits, explicit costs, one-time deliveries and persistent follow-up verified.")
