"""Run gameplay-level enemy motion tests against actual Room and Enemy classes."""
import os
os.environ["SDL_VIDEODRIVER"]="dummy"
os.environ["SDL_AUDIODRIVER"]="dummy"
import math
from types import SimpleNamespace
import pygame
pygame.init()
pygame.display.set_mode((960,540))
from deepcells.entities import Walker, Archer, Knight, Flyer, Myconid, Enemy
from deepcells.rooms import Room
from deepcells import enemy_motion
from deepcells.settings import TILE
room=Room("test","test",40,12)
for y in range(10):
    room.grid[y]=["."]*40
for y in (10,11):
    room.grid[y]=["#"]*40
p=SimpleNamespace(cx=500.,cy=292.,atk=None,hurtbox=lambda:(484,264,32,56))
g=SimpleNamespace(player=p,room=room,attackers=lambda e:0,alert_nearby=lambda e:None,burst=lambda *a:None)
e=Walker(240,320,"test");e.on_ground=True;e.dirx=1
g._enemy_ai_active=(e,)
e.update(1/30,g)
assert 0<e.vx<e.spd_chase,("instant acceleration",e.vx)
for _ in range(12):e.update(1/30,g)
assert e.vx>35 and e.last_seen==(p.cx,p.cy)
assert e._walk_phase>0
# Lose vision behind an opaque wall, but keep the remembered location.
p.cx=680
for y in range(3,10):room.grid[y][17]="#"
assert not e.sees_player(g,500,130)
assert e.last_seen[0]==500
# Gap ahead: the real physics cannot advance into the empty tile.
for y in (10,11):
    room.grid[y][10]="."
e=Walker(320-23,320,"gap");e.on_ground=True;e.dirx=1
e.vx=95
assert not e.safe_step(room,1)
before=e.x
g._enemy_ai_active=(e,)
e.update(1/30,g)
assert e.x<=before+.001,("ledge overshoot",e.x,before)
# Separation reduces the target speed when an ally is close.
a=Walker(200,320,"a");b=Walker(234,320,"b")
g._enemy_ai_active=(a,b)
assert 0<enemy_motion.walking_speed(a,g,100)<100
assert enemy_motion.walking_speed(a,g,-100)==-100
# Never interpolate attacks or change knockback.
a.state="attack";a.vx=260;a.on_ground=True
enemy_motion.steer(a,g,1/30,"windup",0,0)
assert a.vx==260
a.state="idle";a.stun=.1;a.vx=-200
enemy_motion.steer(a,g,1/30,"idle",0,0)
assert a.vx==-200
# Archer steps back when the player is close and there is room.
p.cx=250;p.cy=292
archer=Archer(180,320,"ar");archer.on_ground=True;archer.cool=0
g._enemy_ai_active=(archer,)
archer.update(1/30,g)
assert archer.state=="idle" and archer.vx<0
# Fighter holds position while an attack slot is occupied.
p.cx=259
g.attackers=lambda e:2
e=Walker(200,320,"wait");e.on_ground=True
g._enemy_ai_active=(e,)
e.update(1/30,g)
assert e.state=="idle" and e.vx<=0
# Flight returns with a slowing velocity instead of a fixed maximum.
g.attackers=lambda e:0
flyer=Flyer(240,320,"bat");flyer.state="return"
flyer.home=(flyer.cx+30,flyer.cy)
flyer.vx=0
g._enemy_ai_active=(flyer,)
flyer.update(1/30,g)
assert 0<flyer.vx<170
# V10: compare indexed results with exact live linear queries while
# entities cross buckets, including changing state, death and movement.
from deepcells import vortex_neighbors as VN, combat_polish as CP
import random
rng=random.Random(9217)
crowd=[SimpleNamespace(cx=rng.uniform(-180,8000),cy=rng.uniform(0,700),h=64,w=38,
                       dead=False,boss=False,flying=False,state="idle") for _ in range(240)]
ctx=SimpleNamespace(enemies=crowd,_enemy_ai_active=tuple(crowd),_vortex_ai_max_height=64)
checks=0
for e in VN.ordered(ctx,crowd):
    reference=sum(1 for o in crowd if o is not e and not o.dead and not o.boss and o.state in CP.ATTACK_STATES
                  and abs(o.cx-e.cx)<520 and abs(o.cy-e.cy)<200)
    assert CP.nearby_attackers(ctx,e)==reference
    for direction in (-100,100):
        index=ctx._vortex_ai_index
        indexed=enemy_motion.walking_speed(e,ctx,direction)
        ctx._vortex_ai_index=None
        linear=enemy_motion.walking_speed(e,ctx,direction)
        ctx._vortex_ai_index=index
        assert indexed==linear
    checks+=3
    e.cx+=rng.uniform(-400,400);e.cy+=rng.uniform(-200,200)
    e.state="attack" if rng.random()<.5 else "idle"
    e.dead=rng.random()<.15
assert ctx._vortex_ai_index is None
# Quantify candidate work, not an invented FPS improvement.
index=VN.Neighbors(tuple(crowd))
for e in crowd:index.nearby(e.cx,e.cy,110,128)
assert index.examined<len(crowd)**2//3,(index.examined,len(crowd)**2)
print("V10: indexed/live equivalence",checks,"queries; candidates",index.examined,"vs",len(crowd)**2)

pygame.quit()
print("Enemy motion: acceleration, sight memory, edge protection, spacing, unchanged attack/knockback, archer retreat, group waiting and flight passed.")
