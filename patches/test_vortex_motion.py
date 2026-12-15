"""Vortex: native controller constants, queued dash, attack timing, real title."""
from types import SimpleNamespace as NS
from deepcells import vortex_motion as V
assert V.JUMP_BUFFER==.15 and V.COYOTE==.11
assert V.acceleration(True,0)>V.acceleration(True,1)>V.acceleration(False,1)
p=NS(dead=False,stun=0,jbuf=0.,abuf=0.)
room=object()
i=NS(pressed=lambda k:k=="dash")
assert V.dash_tick(p,i,room,.016)
i.pressed=lambda k:False
assert V.dash_tick(p,i,room,.06)
p.abuf=.15;p.lunge_t=.09
V.take_dash(p);assert not V.dash_tick(p,i,room,.01)
assert p.abuf==0 and p.lunge_t==0
i.pressed=lambda k:k=="dash";assert V.dash_tick(p,i,room,.016)
i.pressed=lambda k:False;assert not V.dash_tick(p,i,object(),.01)
i.pressed=lambda k:k=="dash";assert V.dash_tick(p,i,room,.016)
i.pressed=lambda k:False;assert not V.dash_tick(p,i,room,.12)
p.stun=.1;i.pressed=lambda k:True;assert not V.dash_tick(p,i,room,.016)
calls=[];p.atk={}
@V.attack_substeps
def update(p,dt,g):calls.append(dt)
update(p,.075,None);assert abs(sum(calls)-.075)<1e-8 and max(calls)<=1/120
calls.clear();p.atk_speed=3.
update(p,.075,None);assert abs(sum(calls)-.075)<1e-8 and max(calls)<=1/360+1e-10
# Recovery coalescing must leave preparation/contact at the old precision.
p.atk_speed=1.;p.atk={"w":{"startup":.2,"active":.15,"kind":"melee"},"t":.4}
calls.clear();update(p,.075,None)
assert abs(sum(calls)-.075)<1e-8 and max(calls)<=1/60 and len(calls)==5
p.atk["t"]=.28;calls.clear();update(p,.075,None)
assert max(calls)<=1/120 and len(calls)==9
p.abuf=.1;p.abuf_slot=1
held=NS(held=lambda k:k=="attack")
assert V.attack_slot(p,held)==1
p.abuf=0;assert V.attack_slot(p,held)==0
assert V.attack_slot(p,NS(held=lambda k:False)) is None
print("Vortex controller constants, bounded dash and attack substeps passed.")

import os
os.environ["SDL_VIDEODRIVER"]="dummy";os.environ["SDL_AUDIODRIVER"]="dummy"
import pygame
from pathlib import Path
from deepcells.game import Game
from deepcells.entities import Player
from deepcells.rooms import Room
from deepcells.settings import TILE
old=pygame.display.set_mode
pygame.display.set_mode=lambda size,flags=0,*a,**kw:old(size,0)
g=Game();pygame.display.set_mode=old
g.load_level(0);g.mode="play"
# Exercise the actual installed Player.update on a simple, collision-valid floor.
r=Room("test","test",40,12)
for y in range(12):r.grid[y]=["."]*40
for y in (9,10,11):r.grid[y]=["#"]*40
original_room=g.room
g.room=r
p=g.player;p.x=300;p.y=9*TILE-p.h;p.vx=p.vy=0;p.on_ground=True
g.inp.pressed_set.clear()
# Use native input for idle simulation; direct jbuf drives actual native jump.
p.jbuf=V.JUMP_BUFFER
p.update(1/60,g.inp,g)
assert p.stats["jumps"]>=1 and p.vy<0 and p.jbuf==0
# Landing-buffer regression: native controller consumes exactly one jump.
p.x=300;p.y=9*TILE-p.h-12;p.on_ground=False;p.vx=0;p.vy=250
p.coyote=0;p.air_jumps=0;p.jbuf=V.JUMP_BUFFER
before=p.stats["jumps"]
for _ in range(10):
    p.update(1/60,g.inp,g)
    if p.stats["jumps"]>before:break
assert p.stats["jumps"]==before+1 and p.jbuf==0
for _ in range(3):p.update(1/60,g.inp,g)
assert p.stats["jumps"]==before+1
# Queue a dash just before cooldown ends; never reset its cooldown or grant extra air rolls.
p.x=300;p.y=9*TILE-p.h;p.on_ground=True;p.vy=0;p.roll_t=0;p.roll_cd=.04
p.stun=0;p.jbuf=0.;p.atk=None
before=p.stats["rolls"]
g.inp.pressed_set.add("dash")
p.update(1/60,g.inp,g);g.inp.pressed_set.clear()
assert p.stats["rolls"]==before
for _ in range(5):p.update(1/60,g.inp,g)
assert p.stats["rolls"]==before+1 and p._vortex_dash==0
assert V.biome_room(NS(id=2)) and not V.biome_room(r)
# Real collision simulation of a downward attack, including a single
# effect after contacting solid ground and no extra attack/ammunition use.
from unittest.mock import patch
p.x=300;p.y=9*TILE-p.h-110;p.on_ground=False;p.vx=80;p.vy=30
p.atk=None;p.roll_t=0.;p.roll_cd=0.;p.stun=0.;p.hurt_anim_t=0.
p.jbuf=p.abuf=p.coyote=0.;p._vortex_slam_room=r
g.inp.pressed_set.clear();g.inp.pressed_set.add("attack")
hits=[]
def effect(*args,**kwargs):hits.append((args,kwargs))
with patch.object(g.inp,"held",side_effect=lambda key:key=="down"),patch.object(g,"explode",side_effect=effect):
    p.update(1/60,g.inp,g)
    assert V.slam_active(p) and p.atk is None and p.vy>0
    assert not hits
    g.inp.pressed_set.clear()
    for _ in range(45):
        p.update(1/60,g.inp,g)
        if p.on_ground:break
    assert p.on_ground and not V.slam_active(p) and len(hits)==1
    assert hits[0][0][2]==V.SLAM_RADIUS
    assert V.slam_blocking(p) and p._vortex_slam_recovery>0
    for _ in range(15):p.update(1/60,g.inp,g)
    assert len(hits)==1
    # Grounded down + primary attack remains a normal attack input.
    assert not V.slam_active(p) and not V.slam_blocking(p)
# Actual engine explosion, not only the mock above. Use an ordinary archer
# with sufficient HP and a second distant archer outside the radius.
from deepcells.entities import Archer
old_enemies=g.enemies
near=Archer(p.cx+30,9*TILE,("slam-review",1));far=Archer(p.cx+230,9*TILE,("slam-review",2))
near.hp=near.max_hp=200.;far.hp=far.max_hp=200.
g.enemies=[near,far];p._vortex_slam=True
assert V.slam_land(p,g)
assert near.hp<200. and far.hp==200.
hp=near.hp
assert not V.slam_land(p,g) and near.hp==hp
g.enemies=old_enemies
# Pure cancel paths: dodge, damage, room changes.
p._vortex_slam=True;V.take_dash(p);assert not V.slam_active(p)
p._vortex_slam=True;p.stun=.1;V.slam_tick(p,g.inp,r,.01);assert not V.slam_active(p)
p.stun=0.;p._vortex_slam=True;V.slam_tick(p,g.inp,object(),.01);assert not V.slam_active(p)
p.atk=None
# Native movement and cooldown use the same second at each supported rate.
measure=[]
for hz in (60,90,120,144):
    g.reset_progress(73192);g.room=r;g.mode="play"
    p=g.player;p.x=300;p.y=9*TILE-p.h;p.vx=p.vy=0;p.on_ground=True
    p.roll_cd=.50;p.stun=0.;p.jbuf=p.abuf=0.
    g.inp.pressed_set.clear()
    with patch.object(g.inp,"held",side_effect=lambda key:key=="right"):
        for i in range(hz):
            p.update(1/hz,g.inp,g)
    assert p.on_ground and p.roll_cd<.001
    measure.append(p.x-300)
assert max(measure)-min(measure)<20 and min(measure)>100,measure
print("Native controller at 60/90/120/144 Hz: one second displacement and cooldown",measure)
g.room=original_room
g.mode="title";g.draw()
out=Path("vortex-preview");out.mkdir(exist_ok=True)
pygame.image.save(g.screen,str(out/"title.png"))
pygame.quit()
