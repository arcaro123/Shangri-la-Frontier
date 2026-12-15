"""Actual generated maps, old spawn identity, two accessible gallery shafts."""
import os
os.environ["SDL_VIDEODRIVER"]="dummy";os.environ["SDL_AUDIODRIVER"]="dummy"
import pygame
from pathlib import Path
from unittest.mock import patch
from deepcells.game import Game
from deepcells.levels import build_level
from deepcells import vortex_galleries as V
from deepcells.settings import TILE
old=pygame.display.set_mode
pygame.display.set_mode=lambda size,flags=0,*a,**kw:old(size,0)
g=Game();pygame.display.set_mode=old
out=Path("vortex-block456-preview");out.mkdir(exist_ok=True)
counts=[0]*8
climbed=0
from deepcells.weapons import WEAPONS
from deepcells import vortex_attunements as VA, expedition_features as EF, cartography
# Verify all weapon choices refer to the real catalogue, not guessed IDs.
# Distinct original landmarks, not a single recoloured silhouette.
themes=("coves","mines","panta","gel","cristall","tron","fortalesa","cripta")
landmarks=[V.centerpiece(t) for t in themes]
assert all(im.get_size()==(304,176) and im.get_bounding_rect().w>140 for im in landmarks)
assert len({pygame.mask.from_surface(im).get_bounding_rects().__repr__() for im in landmarks})>1
assert len({pygame.image.tobytes(im,"RGBA") for im in landmarks})==8
for t,im in zip(themes,landmarks):pygame.image.save(im,str(out/f"landmark-{t}.png"))
invalid={w for pair in V.WEAPONS for w in pair if w not in WEAPONS}
assert not invalid,invalid
for n in range(8):
    for seed in range(1,17):
        with patch.object(V,"extend",side_effect=lambda r,s:r):
            oldroom=build_level(n,seed)
        r=build_level(n,seed);info=r.vortex_gallery
        assert EF.candidates(oldroom)==EF.candidates(r),(n,seed,"legacy event placement")
        assert r.spawns[:len(oldroom.spawns)]==oldroom.spawns
        assert r.portal==oldroom.portal and r.start==oldroom.start and r.boss_keys==oldroom.boss_keys
        if not info:continue
        counts[n]+=1
        lo,hi,roof,floor=(info[k] for k in ("lo","hi","roof","floor"))
        assert r.spawns[-2][3]["vortex_gallery"] and r.spawns[-1][3]["vortex_gallery"]
        assert info['weapon'] in WEAPONS
        assert V.gallery_relic(info['theme'],0).get_bounding_rect().height>40
        assert len(info["shafts"])==2 and all(r.tile(x,floor)=="=" for shaft in info["shafts"] for x in shaft)
        assert all(r.tile(x,floor)=="#" for x in range(lo+6,hi-5))
        assert all(r.tile(x,roof)=="." for x in range(lo,hi+1))
        for tx,levels in info["landings"]:
            assert levels[0]==floor and max(b-a for a,b in zip(levels,levels[1:]))<=3
            assert all(r.tile(tx,y)=="=" for y in levels[:-1])
            assert r.tile(tx,levels[-1])=="#"
            assert all(r.tile(tx,y)!="#" for y in range(roof,levels[-1]))
        for y,row in enumerate(oldroom.grid):
            for x,ch in enumerate(row):
                if ch!="#" and ch!=r.grid[y][x]:
                    assert r.grid[y][x]=="=" and any(x in sh for sh in info["shafts"])
        if counts[n]==1:
            g.seed=seed;g.load_level(n);g.mode="play"
            g.player.x=(lo+hi)*TILE/2-g.player.w/2;g.player.y=floor*TILE-g.player.h
            g.fade=0.;g.iris=None;g.room_title_t=0.;g.update_camera(0,snap=True);g.draw()
            pygame.image.save(g.screen,str(out/f"gallery-{n}.png"))
            # Exercise BOTH shafts with actual Player.update, no teleport
            # between landings, no unlocked movement, no mock collision.
            from deepcells.entities import Player
            from types import SimpleNamespace
            p0=g.player
            for tx,levels in g.room.vortex_gallery["landings"]:
                p=Player();g.player=p;p.abilities["djump"]=False
                p.x=(tx+.5)*TILE-p.w/2;p.y=levels[-1]*TILE-p.h
                p.on_ground=True;p.last_safe=(p.x,p.y)
                keys=set();pressed=set()
                inp=SimpleNamespace(axis=lambda:0,held=lambda k:k in keys,pressed=lambda k:k in pressed)
                for attempt in range(len(levels)+1):
                    if p.y+p.h<=floor*TILE+.1:break
                    start=p.y+p.h
                    keys.add("jump");pressed.add("jump")
                    p.update(1/120,inp,g);pressed.clear()
                    for tick in range(180):
                        p.update(1/120,inp,g)
                        if p.on_ground:break
                    assert p.on_ground and p.y+p.h<start-1,(n,seed,tx,start,p.y+p.h,levels)
                assert abs(p.y+p.h-floor*TILE)<.1
                keys.clear();keys.add("down")
                for tick in range(240):
                    p.update(1/120,inp,g)
                    if abs(p.y+p.h-levels[-1]*TILE)<.1 and p.on_ground:break
                assert p.on_ground and abs(p.y+p.h-levels[-1]*TILE)<.1,(n,seed,tx,p.y+p.h,levels)
                climbed+=1
            # Verify the actual horizontal connection between both shafts.
            left,right=g.room.vortex_gallery["landings"]
            p=Player();g.player=p;p.abilities["djump"]=False
            p.x=(left[0]+.5)*TILE-p.w/2;p.y=floor*TILE-p.h
            p.on_ground=True;p.last_safe=(p.x,p.y)
            inp=SimpleNamespace(axis=lambda:1,held=lambda k:False,pressed=lambda k:False)
            for tick in range(600):
                p.update(1/120,inp,g)
                if p.cx>=(right[0]+.5)*TILE:break
            assert p.cx>=(right[0]+.5)*TILE and abs(p.y+p.h-floor*TILE)<.1,(n,seed,p.cx,p.y)
            g.player=p0
# Real choice menu, actual weapon preparation, repeat/reload protection.
for n in range(8):
    for seed in range(1,9):
        r=build_level(n,seed)
        if r.vortex_gallery:break
    else:continue
    break
g.seed=seed;g.expedition_state={};g.load_level(n);g.mode="play"
o=VA.gallery_object(g);assert o in g.expedition_objects
# Map marker is visible only after discovering the gallery; claimed altars
# no longer advertise a reward.
marker=("service",o["x"]/TILE,(o["y"]-24)/TILE)
tx,ty=int(o["x"]//TILE),int((o["y"]-24)//TILE)
g.reveal[ty][tx]=0
assert marker not in cartography.markers(g)
g.reveal[ty][tx]=1
assert marker in cartography.markers(g)
# Open both gallery chests through the real one-use reward handler.
chests=[c for c in g.chests if c.extra.get("vortex_gallery")]
assert len(chests)==2
for c in chests:
    assert not c.taken and c.key not in g.collected
    g.open_chest(c);assert c.taken and c.key in g.collected
    rewards=(len(g.pickups),len(g.drops));g.open_chest(c)
    assert rewards==(len(g.pickups),len(g.drops))
g.player.x=o["x"]-g.player.w/2;g.player.y=o["y"]-g.player.h
g.enemies=[];g.room.active_doors.clear();g.amb_active=None
p=g.player;p.weapons=["espasa","bacul_gel"]
p.atk=None;p.start_attack(0,g.inp,g);before=p.atk["w"]["dmg"];p.atk=None;p.combo_t=0
EF.activate(g,o);assert g.mode=="expedition_event"
g.draw();pygame.image.save(g.screen,str(out/"attunement-menu.png"))
choice=VA.PAIRS[n][0]
assert EF.event_resolve(g,0) and VA.ranks(g)[choice]==1
assert not EF.event_resolve(g,0) and VA.ranks(g)[choice]==1
assert marker not in cartography.markers(g)
p.start_attack(0,g.inp,g)
if choice=="valor":assert p.atk["w"]["dmg"]>before
# Cross-check all synergy paths with copied weapon dictionaries.
g.expedition_state[VA.KEY]={"a":"valor","b":"arcana","c":"ritme"}
w=dict(WEAPONS["espasa"]);a=dict(id="espasa",w=w,last=True)
VA.apply_attack(a,p,g)
assert abs(w["dmg"]/WEAPONS["espasa"]["dmg"]-1.14)<1e-8
assert WEAPONS["espasa"]["dmg"]<w["dmg"]
# Restore only the actual claim; reload must keep the original gallery claim.
g.expedition_state[VA.KEY]={VA.key(g):choice}
p.atk=None;g.save();assert g.load_save()
assert VA.ranks(g)[choice]==1 and VA.claimed(g,VA.gallery_object(g))
assert all(c.taken for c in g.chests if c.extra.get("vortex_gallery"))
g.reset_progress(seed)
assert not any(VA.ranks(g).values())
# Permanent unlocks, old saves and stable offers.
g.meta.setdefault("longquest",{}).pop(VA.CODEX_KEY,None)
g.expedition_state={}
g.level_no=0
first=VA.offer(g,True);assert first==VA.PAIRS[0]
fragments=g.meta.get("fragments",0)
for level in range(8):
    g.level_no=level
    learned=VA.remember(g)
    assert not VA.remember(g)
    assert VA.unlocked(g,"guarda")==(level>=1)
    assert VA.unlocked(g,"flux")==(level>=3)
assert g.meta.get("fragments",0)==fragments+1
g.level_no=0
assert VA.offer(g)==first
g.level_no=1
assert VA.offer(g,True)[1] in VA.UNLOCKS
# Guard is granted only for a connected finisher, shares the original
# six-second cooldown and does not increase global weapon stats.
g.in_hub=False;g.in_sanct=False;p=g.player
g.expedition_state[VA.KEY]={"a":"guarda","b":"guarda","c":"flux","d":"ritme"}
p.shield=0.;p._m2_guard_until=-1
a={"last":False};VA.after_melee(g,a,1);assert p.shield==0
a={"last":True};VA.after_melee(g,a,0);assert p.shield==0
VA.after_melee(g,a,1);assert p.shield==10
p.shield=0.;VA.after_melee(g,a,1);assert p.shield==0
VA.after_melee(g,{"last":True},1);assert p.shield==0
g.real_t+=6.1;VA.after_melee(g,{"last":True},1);assert p.shield==10
# Use the actual installed skill wrapper with a deterministic successful
# skill callback, and verify a rejected press does not reduce cooldown.
from deepcells.vortex_animation import skill_update
@skill_update
def successful_skill(p,i,g):
    p.stats["sk%d"%i]=p.stats.get("sk%d"%i,0)+1;p.scd[i]=10.
successful_skill(p,0,g)
assert abs(p.scd[0]-9.1)<1e-8
@skill_update
def rejected_skill(p,i,g):pass
rejected_skill(p,0,g);assert abs(p.scd[0]-9.1)<1e-8
# Real menu with both additional disciplines available.
g.seed=seed;g.load_level(n);g.mode="expedition_event";g.event_choice=0
g.event_selected=VA.gallery_object(g)
assert g.event_selected
g.draw();pygame.image.save(g.screen,str(out/"attunement-unlocked.png"))
g.mode="play";g.save_meta();g.save();assert g.load_save()
assert len(VA.codex(g)["levels"])==8 and VA.codex(g)["completion_reward"]
g.reset_progress(seed)
assert not any(VA.ranks(g).values()) and VA.unlocked(g,"flux")
print("Five disciplines, permanent unlocks, stable offers, shared guard and successful skill callback verified.")
print("VORTEX gallery coverage across 128 generated maps:",counts)
assert sum(counts)>=32,counts
assert climbed==2*sum(c>0 for c in counts),climbed
print('Native two-way shaft traversals:',climbed)
# V2: route graph and the actual sanctuary door transition, including save.
from deepcells import vortex_routes as VR
from deepcells.levels import NEXT,LEVELS
from types import SimpleNamespace
import random
for hz in (30,60,120,144):
    pacer=VR.FramePacer(0.)
    rng=random.Random(hz);ticks=[]
    for i in range(1,10*hz+1):
        now=i/hz+rng.uniform(-.0008,.0008)
        elapsed=pacer.tick(now)
        if elapsed is not None:ticks.append(elapsed)
    expected=min(hz,60)*10
    assert abs(len(ticks)-expected)<=8,(hz,len(ticks),expected)
    assert min(ticks)>=.010
pacer=VR.FramePacer(0.)
assert pacer.tick(.016) and pacer.tick(2.)
assert pacer.tick(2.001) is None
# Every possible path reaches the last level without revisiting a biome.
routes=[]
def walk(path):
    if LEVELS[path[-1]]["final"]:
        routes.append(path);return
    state=SimpleNamespace(expedition_state={VR.KEY:path},bosses=set())
    opts=VR.options(state,path[-1])
    assert opts and all(n not in path for n in opts)
    for n in opts:walk(path+[n])
walk([0])
assert len(routes)>=8 and all(5==p[-1] for p in routes)
# Legacy late-stage checkpoint: a completed opposite guardian cannot loop.
legacy=SimpleNamespace(expedition_state={},bosses={"b6_0"})
assert VR.options(legacy,7)==[5]
g.reset_progress(7321);g.load_level(0);g.mode="play"
assert VR.history(g)==[0]
g.load_sanctuary(0)
assert {o["target"] for o in g.hub_objs if o["kind"]=="route"}=={1,2}
door=next(o for o in g.hub_objs if o["kind"]=="route" and o["target"]==2)
g.player.x=door["x"]-g.player.w/2;g.player.y=door["y"]-g.player.h
g.update_camera(0,snap=True);g.fade=0.;g.iris=None
g.interact(0);g.draw()
pygame.image.save(g.screen,str(out/"route-choice.png"))
hp=g.player.max_hp
assert VR.enter(g,2)
assert g.level_no==2 and VR.history(g)==[0,2] and g.player.max_hp==hp+6
assert not VR.enter(g,2)
assert g.load_save() and VR.history(g)==[0,2] and g.player.max_hp==hp+6
print("V2 routes:",len(routes),"acyclic complete routes; native refuge and save/reload; browser pacing 30/60/120/144 Hz")

# V2 new generation: three seeded layout families, legacy seed intact.
families=set();annexes=0
for level in range(8):
    for seed2 in range(1,7):
        a=build_level(level,seed2,variation=1)
        b=build_level(level,seed2,variation=1)
        legacy=build_level(level,seed2)
        assert a.vortex_layout_mode in (0,1,2) and legacy.vortex_layout_mode==-1
        families.add(a.vortex_layout_mode)
        assert a.grid==b.grid and a.spawns==b.spawns and a.portal==b.portal
        assert a.start==b.start and a.boss_keys==legacy.boss_keys
        reached={a.main_route[0]}
        for _ in range(len(a.route_points)):
            reached|={y for x,y in a.route_edges if x in reached}|{x for x,y in a.route_edges if y in reached}
        assert set(a.route_points)<=reached
        assert all(a.tile(int(x//TILE),int(y//TILE)) in ("#","=") for ch,x,y,_ in a.spawns if ch=="B")
        v=getattr(a,"vortex_annex",None)
        if v:
            annexes+=1
            assert a.spawns[-1][3]["vault_guard"]==v["guardian"]
            assert a.spawns[v["guardian"]][0]=="E"
            assert all(a.tile(x,v["floor"])=="#" and a.tile(x,v["floor"]-1)=="." for x in v["cols"])
            if annexes==1:
                g.reset_progress(seed2)
                g.expedition_state[VR.LAYOUT_KEY]=True
                g.load_level(level);g.mode="play"
                assert g.room.grid==a.grid
                chest=next(c for c in g.chests if c.extra.get("vortex_annex"))
                guard=next((e for e in g.enemies if e.key==(level,v["guardian"])),None)
                assert guard is not None
                g.open_chest(chest);assert not chest.taken
                guard.dead=True;g.killed.add(guard.key)
                g.open_chest(chest);assert chest.taken
                g.player.x=sum(v["cols"])/len(v["cols"])*TILE-g.player.w/2
                g.player.y=v["floor"]*TILE-g.player.h
                g.fade=0.;g.iris=None;g.update_camera(0,snap=True);g.draw()
                pygame.image.save(g.screen,str(out/"rare-annex.png"))
                g.save();assert g.load_save()
                assert VR.variation(g)==1 and g.room.grid==a.grid
                assert next(c for c in g.chests if c.extra.get("vortex_annex")).taken
assert families=={0,1,2} and annexes>0,(families,annexes)
print("V2 generator: 48 deterministic maps, three layout families; guarded rare annexes:",annexes)

# V4/V5: independent instances, real attack preparation, native item
# selection and both equipped and ground metadata through a real checkpoint.
from deepcells import vortex_gear as GEAR
from deepcells.entities import Drop
from deepcells.combat_polish import FLOORS,FAMILIES
from unittest.mock import patch
assert len(GEAR.AFFIXES)==30
g.reset_progress(72812);g.load_level(0);g.mode="play"
p=g.player
for wid in WEAPONS:
    p.weapons=[wid,"espasa"]
    for k,row in GEAR.AFFIXES.items():
        if not GEAR.compatible(wid,k):continue
        g.expedition_state[GEAR.KEY]={"slots":[{"id":wid,"q":1,"mods":[k]},GEAR.common("espasa")]}
        assert GEAR.equipped(g,0)["mods"]==[k]
        original=dict(WEAPONS[wid]);p.atk=None;p.combo_t=0;p.on_ground=True
        if "ammo" in original:p.ammo[wid]=p.ammo_max(wid)
        p.start_attack(0,g.inp,g)
        assert p.atk is not None
        assert p.atk["w"]["recovery"]>=original["recovery"]*FLOORS[FAMILIES[wid]]
        assert WEAPONS[wid]==original
    p.atk=None
# Distribution, no impossible affixes or conflicting groups.
for level in range(8):
    g.level_no=level
    for wid in WEAPONS:
        for _ in range(12):
            item=GEAR.roll(g,wid)
            assert GEAR.clean(wid,item)==item
            assert len({GEAR.AFFIXES[k][1] for k in item["mods"]})==len(item["mods"])
# Same weapon ID, different actual quality in each slot.
g.reset_progress(72812);g.load_level(0);g.mode="play";p=g.player
p.weapons=["espasa","espasa"]
first={"id":"espasa","q":1,"mods":["power"]}
second={"id":"espasa","q":1,"mods":["tempo"]}
g.expedition_state[GEAR.KEY]={"slots":[first,second]}
p.on_ground=True
p.start_attack(0,g.inp,g);power=p.atk["w"]["dmg"];p.atk=None;p.combo_t=0
p.start_attack(1,g.inp,g);assert power>p.atk["w"]["dmg"];p.atk=None
d=Drop("weapon","espasa",p.cx,p.y+p.h)
d.vortex_gear={"id":"espasa","q":3,"mods":["power","quick","reach"]}
g.drops=[d];g.open_drop_choice(d);g.draw()
pygame.image.save(g.screen,str(out/"gear-choice.png"))
g.choice["t"]=1.
g.inp.pressed_set={"buy1"};g.update_choose(.02);g.inp.clear()
assert GEAR.equipped(g,0)==d.vortex_gear and GEAR.equipped(g,1)==second
assert len(g.drops)==1 and GEAR.on_drop(g.drops[0])==first
g.save();assert g.load_save()
assert GEAR.equipped(g,0)==d.vortex_gear and GEAR.equipped(g,1)==second
assert len(g.drops)==1 and GEAR.on_drop(g.drops[0])==first
print("V4/V5: thirty compatible affixes, distinct same-ID slots, native swap and persisted ground gear.")

# V6: legendary identities and actual gameplay hook regression.
from deepcells import vortex_legends as LEG, weapon_mastery as WM
assert set(LEG.SPECS)==set(WEAPONS)
g.reset_progress(72812);g.load_level(0);g.mode="play";p=g.player
for wid in WEAPONS:
    p.weapons=[wid,"espasa"];p.atk=None;p.combo_t=0;p.on_ground=True
    if "ammo" in WEAPONS[wid]:p.ammo[wid]=p.ammo_max(wid)
    item={"id":wid,"q":4,"mods":[],"legend":wid}
    assert GEAR.clean(wid,item)==item
    assert GEAR.clean(wid,dict(item,legend="invalid"))["q"]==3
    g.expedition_state[GEAR.KEY]={"slots":[item,GEAR.common("espasa")]}
    p.start_attack(0,g.inp,g)
    assert p.atk and p.atk["w"]["vortex_legend"]==wid
    assert "vortex_legend" not in WEAPONS[wid]
    assert p.atk["w"]["recovery"]>=WEAPONS[wid]["recovery"]*FLOORS[FAMILIES[wid]]
    p.atk=None
# Real prepared attack, actual shared effect hooks, no repeated refund.
p.weapons=["espasa","arc"];p.atk=None
g.expedition_state[GEAR.KEY]={"slots":[{"id":"espasa","q":4,"mods":[],"legend":"espasa"},{"id":"arc","q":4,"mods":[],"legend":"arc"}]}
p.start_attack(0,g.inp,g);a=p.atk;a["last"]=True
p.scd[:]=[2.,3.];GEAR.contact(g,a,1)
assert abs(p.scd[1]-2.55)<.001
GEAR.contact(g,a,1);assert abs(p.scd[1]-2.55)<.001
# Primary projectile metadata is separate from the copies and other casts.
p.atk=None
p.start_attack(1,g.inp,g)
shot=SimpleNamespace(x=0.,y=0.,hostile=False)
copy=SimpleNamespace(x=0.,y=0.,hostile=False)
WM.projectiles([shot],p.atk["w"])
assert not hasattr(copy,"_vortex_legend")
shot.x=200.;p.roll_cd=1.
e=SimpleNamespace(boss=False,dead=False,slow=0.,poison=0.)
WM.shot_contact(g,shot,e);assert abs(p.roll_cd-.82)<.001
WM.shot_contact(g,shot,e);assert abs(p.roll_cd-.82)<.001
# Native UI and persistence of legendary identity.
p.atk=None;g.drops=[]
d=Drop("weapon","espasa",p.cx,p.y+p.h)
d.vortex_gear={"id":"espasa","q":4,"mods":["power","quick"],"legend":"espasa"}
g.drops=[d];g.open_drop_choice(d);g.draw()
pygame.image.save(g.screen,str(out/"legendary-choice.png"))
g.choice["t"]=1.;g.inp.pressed_set={"buy1"};g.update_choose(.02);g.inp.clear()
g.save();assert g.load_save()
assert GEAR.equipped(g,0)==d.vortex_gear
print("V6: 19 legendary identities, native attack hooks, shared refunds, primary projectile isolation, menu and reload.")

# V7/V8: actual refuge menu, three-slot cap, transactional offers and upgrade,
# reload and RNG isolation. Do not mutate permanent progression.
from deepcells import vortex_refuge as RF
g.reset_progress(73192);g.load_level(0);g.mode="play"
assert not RF.open_menu(g)
g.load_sanctuary(0);g.mode="pause";g.player.cells=2500
assert ("Mercat i mutacions","vortex_refuge") in g.menu_items()
g.do_menu("vortex_refuge");assert g.mode==RF.MODE
assert not RF.confirm(g,["duel","wind","guard","focus"])[0]
assert not RF.confirm(g,["echo"])[0]
g._refuge_draft=["duel","wind","guard"]
assert RF.confirm(g,g._refuge_draft)[0]
assert g.player.cells==2500 and set(RF.selected(g))=={"duel","wind","guard"}
assert RF.confirm(g,["duel","wind","focus"])[0] and g.player.cells==2460
g._refuge_draft=list(RF.selected(g));g.draw()
pygame.image.save(g.screen,str(out/"mutations-refuge.png"))
rng=random.getstate()
offers=RF.stock(g);assert random.getstate()==rng
assert len(offers)==3 and RF.stock(g)==offers
g._refuge_tab=1;g.draw()
pygame.image.save(g.screen,str(out/"merchant-refuge.png"))
before=g.player.cells;price=offers[0]["price"];item=GEAR.clean(offers[0]["item"]["id"],offers[0]["item"])
assert RF.buy(g,0,0)[0] and g.player.cells==before-price
assert GEAR.equipped(g,0)==item
assert not RF.buy(g,0,1)[0] and g.player.cells==before-price
assert RF.renew(g)[0] and not RF.renew(g)[0]
p=g.player
# A known common slot always has a real compatible forge improvement.
rows=[GEAR.equipped(g,0),GEAR.common(p.weapons[1])]
GEAR.state(g)["slots"]=rows
before=p.cells;cost=RF.forge_cost(g,1)
assert RF.forge(g,1)[0] and p.cells==before-cost
assert GEAR.equipped(g,1)["q"]==1 and len(GEAR.equipped(g,1)["mods"])==1
g._refuge_tab=2;g.draw()
pygame.image.save(g.screen,str(out/"forge-refuge.png"))
before=p.cells;snapshot=RF.stock(g);mutations=RF.selected(g);item=GEAR.equipped(g,1)
g.save();assert g.load_save()
assert g.in_sanct and g.player.cells==before
assert RF.stock(g)==snapshot and RF.selected(g)==mutations
assert not RF.renew(g)[0] and GEAR.equipped(g,1)==item
# New attack snapshots the confirmed mutation set. Real hit-hook effects
# have a per-attack guard and do not duplicate on a repeated callback.
g.load_level(1);g.mode="play";p=g.player
p.weapons=["espasa","arc"];GEAR.state(g)["slots"]=[GEAR.common(w) for w in p.weapons]
p.atk=None;p.on_ground=False;p.roll_cd=1.
p.start_attack(0,g.inp,g);a=p.atk
assert a and a["_refuge_mutations"]==mutations
RF.contact(g,a,1);assert abs(p.roll_cd-.9)<.001
RF.contact(g,a,1);assert abs(p.roll_cd-.9)<.001
assert not RF.buy(g,0,0)[0]
print("V7/V8: limited mutations, independent deterministic stock, no double purchase, native equip/forge and checkpoint reload.")

# V11/V12: seeded plans on actual native entities, stable checkpoint keys,
# all variant animation frames from the existing approved sprites.
from deepcells import vortex_variants as VV, ascension as ASC, pixel_enemies as PX, bestiary as B
from deepcells import approved_enemy_roster as R
kinds=set();rare_tested=False;plans=0
for level in range(1,8):
    for seed in range(1,7):
        g.reset_progress(seed)
        g.expedition_state.pop(ASC.KEY,None)
        g.expedition_state[VR.LAYOUT_KEY]=True
        g.load_level(level);g.mode="play"
        if ASC.second(g):continue
        original=VV.plan
        state=g.expedition_state.get(VV.KEY,{})
        rows=state.get("%s:%s"%(seed,level),[])
        if rows:plans+=1
        assert len(rows)<=3 and len({row[0] for row in rows})==len(rows)
        variants=[e for e in g.enemies if getattr(e,"_asc_kind",None) is not None and not getattr(e,"_vortex_rare",False)]
        for e in variants:
            kinds.add(e._asc_kind)
            assert type(e).__name__ in R.NORMAL and e.key[1] in {row[0] for row in rows}
            assert B.variant_for(e)==ASC.NAMES[e._asc_kind]
        if variants and plans==1:
            e=variants[0];g.player.x=e.cx-100-g.player.w/2;g.player.y=e.y+e.h-g.player.h
            g.fade=0.;g.iris=None;g.update_camera(0,snap=True);g.draw()
            pygame.image.save(g.screen,str(out/"vortex-variant.png"))
        if rows:
            plan_copy=[row[:] for row in rows];ids={e.key for e in variants}
            g.load_level(level)
            assert g.expedition_state[VV.KEY]["%s:%s"%(seed,level)]==plan_copy
            assert {e.key for e in g.enemies if getattr(e,"_asc_kind",None) is not None and not getattr(e,"_vortex_rare",False)}==ids
        rare=next((e for e in g.enemies if getattr(e,"_vortex_rare",False)),None)
        if rare is not None and not rare_tested:
            rare_tested=True
            assert rare.elite and rare.name==VV.RARE_NAME and B.variant_for(rare)==VV.RARE_NAME
            cells=rare.cells;VV.rare(g);assert rare.cells==cells
            VV.rare_tick(rare,.2);assert abs(rare.vuln_mult-rare._asc_vuln*.58)<.001
            VV.rare_tick(rare,1.5);assert rare.vuln_mult==rare._asc_vuln
            VV.rare_tick(rare,3.5);assert abs(rare.vuln_mult-rare._asc_vuln*.58)<.001
            g.player.x=rare.cx-100-g.player.w/2;g.player.y=rare.y+rare.h-g.player.h
            g.fade=0.;g.iris=None;g.update_camera(0,snap=True);g.draw()
            pygame.image.save(g.screen,str(out/"vortex-rare-guardian.png"))
assert plans>0 and len(kinds)>=3 and rare_tested,(plans,kinds,rare_tested)
print("V11/V12: actual variant plans",plans,"palettes",sorted(kinds),"rare guardian verified.")

# V13–V15: actual hub selection, locked ranks, checkpoint compatibility,
# native boss start/defeat, permanent idempotent rewards and safe pulse gaps.
from deepcells import vortex_fractures as DF, boss_identity as BI, boss_patterns as BP
from deepcells.bosses import DragonBoss,KingBoss
from deepcells import biome_dynamic as BD
g.meta["longquest"]={}
g.reset_progress(73192);g.load_hub();g.mode="pause"
assert ("Fractures del Vòrtex","vortex_fractures") in g.menu_items()
g.do_menu("vortex_fractures");assert g.mode==DF.MODE
assert not DF.choose(g,5)
g.draw();pygame.image.save(g.screen,str(out/"fractures-locked.png"))
# Advance the permanent record as a prior legitimate completion would.
DF.record(g.meta)["unlocked"]=5
assert DF.choose(g,5)
g.draw();pygame.image.save(g.screen,str(out/"fractures-unlocked.png"))
g.new_game("espadatxi")
assert DF.rank(g)==5 and g.trial==0
assert g.player.flasks==max(1,g.player.max_flasks-1)
assert all(getattr(e,"_vortex_fracture_speed",0)==.08 for e in g.enemies if not e.boss)
assert g.load_save() and DF.rank(g)==5
for level in range(8):
    g.load_level(level);g.mode="play"
    assert len(BD.generate(g))<=3
    for b in [e for e in g.enemies if e.boss]:
        if type(b).__name__ not in BI.PROFILES:continue
        for phase in (1,2,3):
            for cycle in (0,1):
                for chain in (0,1):
                    lo,hi=b.arena[0]+48,b.arena[1]-48
                    zones=BI.zones(b,g.player,phase,chain,cycle)
                    if zones:
                        edges=sorted((x-w,x+w) for x,_,w in zones)
                        gaps=[edges[0][0]-lo]+[a[0]-z[1] for z,a in zip(edges,edges[1:])]+[hi-edges[-1][1]]
                        assert max(gaps)>=64
g.load_level(1);g.mode="play"
b=next(e for e in g.enemies if isinstance(e,DragonBoss))
b.awake=True;b.g=g;b.hp=b.max_hp*.45;b.script=None;b.tele=b.swing=0.
g.start_boss(b)
p=g.player;p.x=b.cx-100-p.w/2;p.y=b.floor_px-p.h
b._special=dict(phase=b.phase(),cool=0.,warning=0.,zones=[],chain=0,rest=0.,pulse=0.)
BP.tick(g,.016);assert b._special["warning"]>0
b.pick();assert b.script is None
g.fade=0.;g.iris=None;g.update_camera(0,snap=True);g.draw()
pygame.image.save(g.screen,str(out/"fracture-dragon.png"))
# Hurt during the native fight invalidates the perfect achievement even
# if the player subsequently heals. No reward from a duplicate callback.
p.invuln=0.;p.roll_t=0.;p.shield=0.;p.hp=p.max_hp
p.hurt(.2,b.cx,g,knock=False,source="test")
assert b._vortex_mastery_hit
p.hp=p.max_hp;b.dead=True;g.on_boss_dead(b)
assert "guardian:DragonBoss" not in DF.record(g.meta).get("mastery",[])
g.reset_progress(73192);g.load_level(1);g.mode="play"
b=next(e for e in g.enemies if isinstance(e,DragonBoss));b.awake=True;b.g=g
g.start_boss(b);assert not b._vortex_mastery_hit
b.dead=True;g.on_boss_dead(b)
assert "guardian:DragonBoss" in DF.record(g.meta)["mastery"]
before=g.meta["fragments"];assert not DF.award(g,"guardian:DragonBoss",2) and g.meta["fragments"]==before
# Unlock exactly the next rank only at the actual final exit.
DF.record(g.meta)["unlocked"]=0
g.expedition_state[DF.KEY]=0
DF.finish(g,"win");assert DF.record(g.meta)["unlocked"]==0
g.load_level(5);g.mode="win";g.bosses.update(g.room.boss_keys);g.bosses.add("boss2")
DF.finish(g,"win");assert DF.unlocked(g.meta)>=1
before=g.meta["fragments"];DF.finish(g,"win");assert g.meta["fragments"]==before
print("V13–V15: six cumulative ranks, native boss telegraph and safe gaps, persistent selection, perfect fight reward and guarded progression.")

# V16/V17: modern-only events, actual location/choice hooks, persistent
# decisions, meaningful route/merchant consequences and one-time delivery.
from deepcells import vortex_encounters as VE, encounter_context as EC
assert len(VE.SPECS)+len(EF.EVENTS)==20
g.reset_progress(73192);g.expedition_state[VR.LAYOUT_KEY]=True;g.load_level(1);g.mode="play"
spots=EF.candidates(g.room);assert spots
sx,sy=spots[len(spots)//2]
g.enemies=[];g.amb_active=None;g.room.active_doors=set()
p=g.player;p.x=sx-p.w/2;p.y=sy-p.h;p.cells=1000
g.room_title_t=0.;g.fade=0.;g.iris=None
o=dict(key="v2:caravan:0",kind="v2:caravan",name=VE.SPECS["caravan"][0],effect="event",prop="crate",x=sx,y=sy)
g.expedition_objects=[o]
assert VE.valid(g,o)
EF.activate(g,o);assert g.mode=="expedition_event"
g.draw();pygame.image.save(g.screen,str(out/"event-caravan.png"))
EF.event_resolve(g,0);assert EF.status(g,o)["done"] and VE.benefit(g,"trade")==15
assert p.cells==980
EF.event_resolve(g,0);assert p.cells==980
g.load_sanctuary(1);g.mode="pause"
price=RF.stock(g)[0]["price"];before=g.player.cells
assert RF.buy(g,0,0)[0] and g.player.cells==before-price+15
assert VE.benefit(g,"trade")==0
VE.add(g,"delivery",26);before=g.player.cells
EF.refuge_reward(g);assert g.player.cells==before+26
EF.refuge_reward(g);assert g.player.cells==before+26
g.save();assert g.load_save()
assert "caravan" in VE.permanent(g.meta)["discoveries"]
# Natural schedules remain reproducible and never add another encounter site.
natural=0
for level in range(1,8):
    for seed in range(1,5):
        g.reset_progress(seed);g.expedition_state[VR.LAYOUT_KEY]=True
        g.load_level(level);g.mode="play"
        events=[o for o in EF.objects(g) if VE.kind(o)]
        assert len(events)<=1
        if events:
            natural+=1
            old=[dict(o) for o in events];EF.prepare(g)
            assert [o for o in EF.objects(g) if VE.kind(o)]==old
assert natural>0
print("V16/V17: 20 ordinary encounters, stable modern schedules, native transaction, persistent choice and one-time refuge delivery.")

# V18/V19: native guild menu, project gates, real bays, class kit
# preservation, run-only rank and specialization through checkpoint reload.
from deepcells import vortex_guild as GU, sanctuary_life_upgrade as LIFE
from deepcells.classes import CLASSES
g.meta["longquest"]={}
g.reset_progress(73192);g.load_hub();g.mode="pause"
assert ("Casa dels gremis","vortex_guild") in g.menu_items()
g.do_menu("vortex_guild");assert g.mode==GU.MODE
g.draw();pygame.image.save(g.screen,str(out/"guild-classes.png"))
assert set(GU.CLASS_PATHS)=={c["id"] for c in CLASSES} and not GU.restore(g,"garden")
g.meta["restoration"]=3;g.meta["fragments"]=10
VE.permanent(g.meta)["aid"]=["garden","archive","forge"]
for k in GU.PROJECTS:
    original=LIFE.room_panel(g,k,3)
    assert GU.restore(g,k)
    updated=LIFE.room_panel(g,k,3)
    assert updated.get_size()==original.get_size()
    assert pygame.image.tobytes(updated,"RGBA")!=pygame.image.tobytes(original,"RGBA")
    assert not GU.restore(g,k)
assert g.meta["fragments"]==4
g._guild_tab=1;g.draw();pygame.image.save(g.screen,str(out/"guild-projects.png"))
for c in CLASSES:
    for path in (0,1):
        GU.meta(g)["paths"][c["id"]]=path
        g.new_game(c["id"]);p=g.player
        assert p.weapons==c["weapons"] and p.skills==c["skills"]
        assert p.max_flasks==c.get("flasks",2)+1
        assert GEAR.equipped(g,0)["q"]==1
        assert GU.rank(g)==1 and GU.profile(g)==GU.CLASS_PATHS[c["id"]][path]
        assert g.expedition_state[GU.KEY]["archive_used"]
        p.on_ground=True;p.atk=None
        p.start_attack(0,g.inp,g)
        assert p.atk and p.atk["_guild_effect"][0]==GU.profile(g)[1]
        g.save();assert g.load_save()
        assert GU.rank(g)==1 and GU.profile(g)==GU.CLASS_PATHS[c["id"]][path]
        g.expedition_state[VR.KEY]=[0,1,2,3,4]
        assert GU.rank(g)==3
        assert GU.inheritance(g)["completed"]==4
print("V18/V19: three project services, restored actual panels, fourteen class branches, fixed native kits and saved ranks.")

# V20/V21 read-only comparison and actual map menu, no save side effects.
from deepcells import vortex_overview as OVER
g.reset_progress(73192);g.load_level(0);g.mode="pause"
assert ("Mapa de l’expedició","vortex_route_map") not in g.menu_items()
g.do_menu("pause_archive")
assert ("Mapa de l’expedició","vortex_route_map") in g.menu_items()
path,edges,nodes,altars=OVER.map_data(g)
assert path==[0] and nodes[0]=="current" and {n for n,s in nodes.items() if s=="next"}==set(VR.options(g,0))
g.do_menu("vortex_route_map");assert g.mode==OVER.MODE
g.draw();pygame.image.save(g.screen,str(out/"route-overview.png"))
common=GEAR.common("espasa");rare={"id":"espasa","q":2,"mods":["power","tempo"]}
before=dict(WEAPONS["espasa"]);base=OVER.stats(common);improved=OVER.stats(rare)
assert improved[0]>base[0] and improved[1]<=base[1] and WEAPONS["espasa"]==before
conditional={"id":"espasa","q":1,"mods":["resolve"]}
assert OVER.stats(conditional)==base
g.mode="play";p=g.player
d=Drop("weapon","espasa",p.cx,p.y+p.h);d.vortex_gear=rare
g.drops=[d];g.open_drop_choice(d);g.draw()
pygame.image.save(g.screen,str(out/"equipment-comparison.png"))
print("V20/V21: native read-only comparison, route graph and equipment figures without conditional stat mutation.")

pygame.quit()
