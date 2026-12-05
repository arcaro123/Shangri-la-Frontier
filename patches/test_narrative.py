"""Narrative regression and real engine screenshot tests."""
import os
os.environ["SDL_VIDEODRIVER"]="dummy"
os.environ["SDL_AUDIODRIVER"]="dummy"
import pygame
from pathlib import Path
from deepcells.game import Game
from deepcells import narrative as N, exploration as EX, encounter_context as EC, fracture as FR
def ready():
    m={"restoration":3,"npc_memory":{}}
    EX.archive(m).update(records=list(range(8)),links=list(range(3)),guardians=[1,4,7])
    EC.memory(m).update(spring_restored=True,memorials=[1,2],deliveries=["missing"])
    return m
m=ready();assert N.ending(m)=="main"
assert N.decide(m,"iora","share") and not N.decide(m,"iora","preserve")
assert N.decide(m,"bram","share");assert N.ending(m)=="alternative"
assert N.record_win(m,"a")=="alternative"
assert N.decide(m,"orun","preserve") and N.decide(m,"luma","preserve")
assert N.ending(m)=="secret"
assert N.record_win(m,"b")=="secret"
assert N.decide(m,"neri","share")
assert N.ending(m)=="complete"
assert N.record_win(m,"c")=="complete" and N.record_win(m,"a")=="alternative"
assert len(N.state(m)["endings"])==3
assert not N.decide({"restoration":0},"bram","share")
original=pygame.display.set_mode
pygame.display.set_mode=lambda size,flags=0,*a,**kw:original(size,0)
g=Game()
pygame.display.set_mode=original
g.meta["longquest"]=m["longquest"];g.meta["restoration"]=3
g.meta["npc_memory"]=m["npc_memory"]
g.load_hub();g.mode="play";g.fade=0.;g.iris=None
out=Path("narrative-preview");out.mkdir(exist_ok=True)
# Test new conversation through the same actual game dialogue path.
N.state(g.meta)["choices"].pop("mapes")
FR.talk(g,"iora")
assert "Parlar: El mapa compartit" in N.options(g,"iora",FR.MEM.options(g,"iora"))
assert N.start(g,"iora")
g.draw();pygame.image.save(g.screen,str(out/"missio.png"))
assert N.decide(g.meta,"iora","share")
assert not N.available(g,"iora")
assert len(N.options(g,"iora",FR.MEM.options(g,"iora")))==4
g.mode="play";g.dialog=None
key,x,y=next(n for n in g.npcs if n[0]=="iora")
g.player.x=x-g.player.w/2;g.player.y=y-g.player.h;g.update_camera(0,snap=True)
g.draw();pygame.image.save(g.screen,str(out/"santuari.png"))
for result in N.ENDINGS:
    N.state(g.meta)["runs"][str(g.run_id)]=result
    g.mode="win";g.draw();pygame.image.save(g.screen,str(out/("final-"+result+".png")))
g.save_meta()
assert len(N.state(g.meta)["choices"])==5
pygame.quit()
print("Narrative: five eligibility gates, irreversible decisions, four ending paths, repeatable expeditions and actual dialog/epilogue rendering.")
