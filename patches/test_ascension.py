"""Exercise the actual engine with the dummy SDL display, not a mock game."""
import os
os.environ["SDL_VIDEODRIVER"]="dummy"
os.environ["SDL_AUDIODRIVER"]="dummy"
import pygame
from pathlib import Path
from deepcells.game import Game
from deepcells import ascension as a, progression as pg, memories, pixel_enemies as px
from deepcells.levels import LEVELS,NEXT

assert a.factors(0)==(1.,1.)
assert all(a.factors(n)[0]<a.factors(n+1)[0] for n in range(4))
assert all(a.factors(n,True)[0]>a.factors(n)[0] for n in range(5))
original=pygame.display.set_mode
pygame.display.set_mode=lambda size,flags=0,*args,**kwargs:original(size,0)
g=Game()
pygame.display.set_mode=original
g.meta["longquest"]={}
g.meta["engravings"]={}
g.meta["fragments"]=0
g.load_level(0);g.mode="play"
p=g.player
assert not a.second(g)
assert all(not hasattr(e,"_asc_kind") for e in g.enemies)
last=next(k for k,ns in NEXT.items() if any(LEVELS[n]["final"] for n in ns))
g.load_sanctuary(last)
assert a.state(g)["prepared"]
assert g.upgrade_cost(1)==0
assert pg.effective_cost(g.meta,"paths",0)==0
for i in range(len(pg.nodes("paths"))):
    assert pg.purchase(g,"paths",i),(i,pg.state(g.meta,"paths",i))
for wid in p.weapons:
    assert pg.purchase(g,wid,0)
    assert pg.purchase(g,wid,1)
    assert pg.purchase(g,wid,2)
    assert pg.purchase(g,wid,3)
    assert pg.state(g.meta,wid,4)=="Una altra tècnica triada"
for n in (1,2):
    for i in range(3):assert "adquirida" in memories.select(g,"paths",n)
    assert a.rank(g,n)==3
while p.max_flasks<5:assert "adquirida" in memories.select(g,"paths",3)
assert memories.select(g,"paths",3)=="Millora al màxim."
assert (p.brut,p.tact,p.surv)==(3,3,3)
final=next(i for i,v in enumerate(LEVELS) if v["final"])
g.load_level(final);g.mode="play"
for k in g.room.boss_keys:g.bosses.add(k)
g.enemies.clear()
before=(p.max_hp,p.dmg_lvl,p.max_flasks,tuple(p.weapons),tuple(p.skills),p.cells,g.deaths,g.run_id)
x,y=g.room.portal
g.start_door(x,y,"coves",lambda:setattr(g,"win_t",.01))
g.door_anim["action"]();g.door_anim=None
assert g.mode=="ascension_fall" and a.state(g)["phase"]=="pending"
out=Path("ascension-preview");out.mkdir(exist_ok=True)
for t in (1.,2.7,3.8,5.9):
    g._asc_time=t;g.draw();pygame.image.save(g.screen,str(out/("fall-%.1f.png"%t)))
g._asc_time=6.9;g.update(.2)
assert a.second(g) and g.level_no==0 and g.mode=="play"
assert not a.state(g).get("prepared") and g.upgrade_cost(1)>=20
assert (p.max_hp,p.dmg_lvl,p.max_flasks,tuple(p.weapons),tuple(p.skills),p.cells,g.deaths,g.run_id)==before
assert a.state(g)["gifts"]==[0]
speed=p.speed_mult;a.apply_gifts(g);assert speed==p.speed_mult
assert a.record(g)["ascension_seen"]
assert g.load_save() and a.second(g) and a.state(g)["gifts"]==[0]
g.load_level(final);g.mode="play"
assert a.state(g)["gifts"]==[0,1,2,3]
assert any(getattr(e,"_asc_kind",None) is not None for e in g.enemies)
for e in g.enemies:
    if getattr(e,"_asc_kind",None) is not None:
        kind=e._asc_kind
        before_variant=(e.cells,e._asc_ward,e._asc_regen,e._asc_vuln)
        a.mark_variant(e,kind)
        assert (e.cells,e._asc_ward,e._asc_regen,e._asc_vuln)==before_variant
        assert abs(e._asc_regen-e.max_hp*.24)<.001
        e.render(g.screen,(e.cx-350,e.y-200))
        pygame.image.save(g.screen,str(out/"variant.png"));break
for k in g.room.boss_keys:g.bosses.add(k)
x,y=g.room.portal
g.start_door(x,y,"coves",lambda:setattr(g,"win_t",.01))
g.door_anim["action"]();g.door_anim=None
assert g.win_t==.01 and g.mode!="ascension_fall"
g.record_expedition("win")
assert a.record(g)["ascension_complete"]
g.mode="win";g.draw_win();pygame.image.save(g.screen,str(out/"victory.png"))
pygame.quit()
print("Ascension checks passed: original route, final training, actual fall rendering, saved return, four gifts, real enemy sprites and one-time final.")
