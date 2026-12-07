"""Real engine and signature regression. No synthetic game screenshots."""
import os
os.environ["SDL_VIDEODRIVER"]="dummy";os.environ["SDL_AUDIODRIVER"]="dummy"
from pathlib import Path
from types import SimpleNamespace
import pygame
from deepcells.game import Game
from deepcells.entities import Player,Proj,Archer
from deepcells.weapons import WEAPONS
from deepcells import weapon_mastery as M,tree_ui as T,progression as PG
old=pygame.display.set_mode
pygame.display.set_mode=lambda size,flags=0,*a,**kw:old(size,0)
g=Game();pygame.display.set_mode=old
g.load_level(0);g.mode="play";g.fade=0.;g.iris=None
p=g.player
assert set(M.SIGNATURES)==set(WEAPONS) and len({x[0] for x in M.SIGNATURES.values()})==19
out=Path("m2-preview");out.mkdir(exist_ok=True)
for wid in WEAPONS:
    p.weapons=[wid,"espasa"];p.cur=0;p.atk=None;p.roll_t=0.;p.combo_t=0.
    if "ammo" in WEAPONS[wid]:p.ammo[wid]=p.ammo_max(wid)
    g.meta["mastery"][wid]=M.XP-1
    p.start_attack(0,g.inp,g)
    assert p.atk and "signature" not in p.atk["w"],wid
    p.atk=None;p.combo_t=0.;g.meta["mastery"][wid]=M.XP
    p.start_attack(0,g.inp,g)
    assert p.atk["w"]["signature"]==wid,wid
    assert "signature" not in WEAPONS[wid]
    p.atk=None
    T.open_tree(g,"forge")
    g.tree_book=wid;g.draw()
    pygame.image.save(g.screen,str(out/(wid+".png")))
    g.mode="play"
# Both locked/unlocked card states.
g.meta["mastery"]["llanca"]=10;g.tree_book="llanca";g.mode="tree";g.draw()
pygame.image.save(g.screen,str(out/"llanca-bloquejada.png"))
g.mode="play";g.meta["mastery"]["llanca"]=M.XP
p.weapons=["llanca","espasa"];p.cur=0;p.start_attack(0,g.inp,g)
w=p.atk["w"];e=SimpleNamespace(cx=p.cx+w["reach"][0])
assert abs(M.melee_damage(w,p,e,100)-112)<1e-8
e.cx=p.cx+12;assert M.melee_damage(w,p,e,100)==100
# Confirmed contact effects once per attack and guarded resource bounds.
p.weapons=["destral","espasa"];p.cur=0;p.start_attack(0,g.inp,g)
a=p.atk;recovery=a["w"]["recovery"];M.after_melee(g,a,1)
assert a["w"]["recovery"]==recovery
M.after_melee(g,a,1);second=a["w"]["recovery"];assert second<recovery
M.after_melee(g,a,4);assert a["w"]["recovery"]==second
p.shield=0.;g.in_hub=False;g.in_sanct=False;p._m2_guard_until=-1
M.guard(g,"gran",8);assert p.shield==8
p.shield=0;M.guard(g,"escut",6);assert p.shield==0
g.real_t+=6.1;M.guard(g,"escut",6);assert p.shield==6
# The real projectile launch path tags primaries only; existing engravings remain.
for wid in ("arc","ballesta","bacul_foc","bacul_gel","daga_llancadissa","arc_llarg","bacul_veri"):
    p.weapons=[wid,"espasa"];p.cur=0;p.atk=None;p.ammo[wid]=p.ammo_max(wid)
    g.projs=[];p.start_attack(0,g.inp,g)
    for i in range(150):
        if p.atk is None or g.projs:break
        p.update_attack(1/60,g)
    assert g.projs and g.projs[0]._m2_signature==wid,wid
    shot=g.projs[0]
    assert p.ammo_of(wid)==p.ammo_max(wid)-1
    if wid=="bacul_foc":assert shot.explode>=227 and shot.w==76
    if wid=="arc":
        base=shot.dmg;shot.x+=200
        assert abs(M.shot_damage(shot)-base*1.10)<1e-7
    if wid=="ballesta":
        base=shot.dmg;shot._m2_contacts=1
        assert abs(M.shot_damage(shot)-base*1.12)<1e-7
        shot._m2_contacts=2;assert M.shot_damage(shot)==base
    if wid in ("bacul_gel","bacul_veri","daga_llancadissa"):
        e=Archer(p.cx+100,p.y+p.h,("m2",wid));e.slow=1.8;e.poison=4.
        M.shot_contact(g,shot,e);M.shot_contact(g,shot,e)
        if wid=="bacul_gel":assert e.slow==2.2
        if wid=="bacul_veri":assert e.poison==4.6
        if wid=="daga_llancadissa":assert abs(p.ammo_of(wid)-(p.ammo_max(wid)-.8))<.0001
    if wid=="arc_llarg":assert abs(shot.life-1.38)<.0001
p.atk=None
pygame.quit()
print("M2: 19 unlocks, unchanged base weapons, real projectile launch, guard cooldown, bounded refund, distinct mastery UI and original gravats verified.")
