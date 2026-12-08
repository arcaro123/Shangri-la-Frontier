"""N3: natural selection, original stats and actual engine render with variant sprites."""
import os
os.environ["SDL_VIDEODRIVER"]="dummy";os.environ["SDL_AUDIODRIVER"]="dummy"
import random,json
from pathlib import Path
from types import SimpleNamespace
import pygame
from deepcells.game import Game
from deepcells import entities as E,exceptional_enemies as N,bestiary as B,pixel_enemies as PX,field_bestiary as F
from deepcells.levels import build_level
old=pygame.display.set_mode
pygame.display.set_mode=lambda size,flags=0,*a,**kw:old(size,0)
g=Game();pygame.display.set_mode=old
out=Path("n3-preview");out.mkdir(exist_ok=True)
counts={k:0 for k in N.SPECS};selected={}
rng=random.getstate()
for seed in range(128):
    assert len(N.levels(seed))==2 and all(1<=n<=6 for n in N.levels(seed))
    for level in N.levels(seed):
        room=build_level(level,seed)
        # Match the real original spawn IDs, without allocating entities.
        ctx=SimpleNamespace(room=room,benches=[(x,y) for tag,x,y,_ in room.spawns if tag=="B"],expedition_objects=[],seed=seed,level_no=level,in_hub=False,in_sanct=False,expedition_state={},enemies=[])
        N.prepare(ctx)
        idx=ctx.expedition_state["n3_layout"][str(level)]
        if idx is not None:
            assert idx in N.candidate_indices(ctx)
            kind=N.SPAWN_KIND[room.spawns[idx][3]["cls"]];counts[kind]+=1
            selected.setdefault(kind,(seed,level))
            N.prepare(ctx);assert ctx.expedition_state["n3_layout"][str(level)]==idx
assert random.getstate()==rng
assert all(counts.values()),counts
assert max(counts.values())<.78*sum(counts.values()),counts
for kind,cls in (("archer",E.Archer),("knight",E.Knight),("mage",E.Mage)):
    # Verify all derived frames preserve alpha, geometry and actual scale.
    for role,n in PX.INDEX[kind].items():
        for i in range(n):
            normal=PX.frame(kind,role,i,1,80)[0];var=N.variant_frame(kind,role,i,1,80)[0]
            assert normal.get_size()==var.get_size()
            assert normal.get_bounding_rect()==var.get_bounding_rect()
    e=cls(400,300,("n3",kind));before=(e.hp,e.max_hp,e.w,e.h,e.dmg,e.cells)
    assert N.decorate(e,kind) and (e.hp,e.max_hp,e.w,e.h,e.dmg,e.cells)==before
    assert B.variant_for(e)==N.SPECS[kind][0]
    assert not N.decorate(cls(400,300,None,elite=True),kind)
    asc=cls(400,300,None);asc._asc_kind=1;assert not N.decorate(asc,kind)
    surf=pygame.Surface((960,540));e.render(surf,(0,0));assert N._DRAW_KIND is None
# Exercise real natural spawns and screenshot the existing world renderer.
for kind,(seed,level) in selected.items():
    for attempt in range(seed,seed+256):
        if level not in N.levels(attempt):continue
        g.seed=attempt;g.expedition_state={};g.killed=set();g.load_level(level);g.mode="play"
        e=next((x for x in g.enemies if getattr(x,"_n3_kind",None)==kind),None)
        if e:break
    assert e is not None,(kind,level)
    original=e.key;idx=g.expedition_state["n3_layout"][str(level)]
    assert original==(level,idx)
    if kind=="archer":assert type(e) is E.Archer and g.room.spawns[idx][3]["cls"] in ("darkelf","archer")
    g.player.x=e.cx-100-g.player.w/2;g.player.y=e.y+e.h-g.player.h
    g.fade=0.;g.iris=None;g.room_title_t=0.;g.update_camera(0,snap=True)
    g.draw();pygame.image.save(g.screen,str(out/(kind+"-world.png")))
    # Observe a naturally generated variant and use the production bestiary selector.
    g.player.x=e.cx-g.player.w/2;g.player.y=e.y+e.h-g.player.h
    B.observe(g,[e]);key=type(e).__name__;entry=g.meta["bestiary"][key]
    assert N.SPECS[kind][0] in entry["variants"]
    B.open_menu(g);g.bestiary_sel=next(i for i,row in enumerate(B.DATA) if row[0]==key)
    choices=F.preview_choices(key,entry);g._m6_clip=choices.index(("idle",kind));g.draw()
    pygame.image.save(g.screen,str(out/(kind+"-bestiary.png")));g.mode="play"
    # Same checkpoint selection; a previously defeated variant isn't moved.
    g.killed.add(original);g.load_level(level)
    assert not any(getattr(x,"_n3_kind",None) for x in g.enemies)
    assert g.expedition_state["n3_layout"][str(level)]==idx
# Real state hooks, isolated controllable geometry.
g.load_level(0);g.mode="play";g.boss=None;g.amb_active=None
r=g.room;g.room=SimpleNamespace(line_clear=lambda *a:True)
g.player.x=440;g.player.y=250
e=E.Mage(380,300,None);o=E.Archer(405,300,None)
N.decorate(e,"mage");e.on_ground=True;e.cool=0;o.hp=o.max_hp*.4
e.can_see=lambda *a:True;g.enemies=[e,o];g._enemy_ai_active=tuple(g.enemies)
N.mage(e,.016,g,lambda *a:None)
assert e.state=="n3_channel" and e._n3_used
oldhp=o.hp
for _ in range(60):N.mage(e,1/60,g,lambda *a:None)
assert abs(o.hp-oldhp-o.max_hp*.15)<.00001 and e.state=="idle"
e.cool=0;N.mage(e,.016,g,lambda *a:None);assert e.state=="idle"
e=E.Mage(380,300,None);N.decorate(e,"mage");e.on_ground=True;e.cool=0;e.can_see=lambda *a:True;g.enemies=[e,o];g._enemy_ai_active=tuple(g.enemies)
N.mage(e,.016,g,lambda *a:None);assert e.state=="n3_channel"
g.room.line_clear=lambda *a:False;hp=o.hp;N.mage(e,.1,g,lambda *a:None);assert o.hp==hp and e.state=="idle"
g.room.line_clear=lambda *a:True
e=E.Archer(380,300,None);N.decorate(e,"archer");e.on_ground=True;e.safe_step=lambda *a:True;e.can_see=lambda *a:True
e._n3_shot=e.t;N.archer(e,.01,g,lambda *a:None);assert e.vx==0
e.t+=.43;N.archer(e,.01,g,lambda *a:None);assert e.state=="n3_reposition"
e.safe_step=lambda *a:False;N.archer(e,.01,g,lambda *a:None);assert e.state=="idle" and e.vx==0
e=E.Knight(380,300,None);N.decorate(e,"knight")
def winding(e,*a):e.state="windup";e.st=.62
N.knight(e,.016,g,winding);assert e.st==.88
e.state="attack"
def recovery(e,*a):e.state="recover";e.st=.36
N.knight(e,.016,g,recovery);assert e.st==.9
g.room=r
(out/"generation.json").write_text(json.dumps({"seeds":128,"opportunities":256,"variants":counts},indent=2))
pygame.quit()
print("N3: 128 seed plans, real natural variants, original base stats and alpha, one-use healing, interrupted channel, retreat and recovery, stable IDs.")
