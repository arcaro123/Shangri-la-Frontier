import os
os.environ["SDL_VIDEODRIVER"]="dummy"
os.environ["SDL_AUDIODRIVER"]="dummy"
import pygame
from types import SimpleNamespace
pygame.init();pygame.display.set_mode((960,540))
from deepcells.rooms import Room
from deepcells.entities import Player,Knight
from deepcells.levels import build_level,LEVELS
from deepcells import lift_polish as lp
room=Room("test","test",40,24)
room.add_lift(10,6,12);room.add_lift(10,12,18)
lp.merge(room)
assert len(room.lifts)==1
l=room.lifts[0];assert l["stops"]==[192,384,576]
p=Player();p.x=l["x"]-p.w/2;p.y=192-p.h
assert room.use_lift(p,1)
for _ in range(120):room.update_lifts(p,1/60)
assert l["y"]==384 and p.y+p.h==384 and not l["riding"]
assert room.use_lift(p,1)
for _ in range(120):room.update_lifts(p,1/60)
assert l["y"]==576 and p.y+p.h==576
assert not room.use_lift(p,1)
assert room.use_lift(p,-1)
for _ in range(120):room.update_lifts(p,1/60)
assert l["y"]==384 and p.y+p.h==384
p.y=192-p.h
assert room.use_lift(p,1) and not l["riding"]
for _ in range(120):room.update_lifts(p,1/60)
assert l["y"]==192 and p.y+p.h==192
assert room.use_lift(p,1) and l["riding"]
# Verify directional contextual keys without leaking an ability press.
l["riding"]=False;l["target"]=l["y"]=384;p.y=384-p.h
inp=SimpleNamespace(pressed_set={"spring"})
inp.pressed=lambda k:k in inp.pressed_set
g=SimpleNamespace(player=p,room=room,inp=inp,sfx=SimpleNamespace(play=lambda *a:None))
assert lp.controls(g) and not inp.pressed_set and l["target"]==192
# Seal the boss landing even in a room with no active horizontal doors.
l["riding"]=False;l["target"]=l["y"]=384;p.y=384-p.h
room.active_doors=set()
boss=SimpleNamespace(dead=False,arena=(l["x"]-120,l["x"]+120),floor_px=384)
lp.lock_for_boss(room,p,boss)
assert lp.locked_near(room,p)
assert not room.use_lift(p,1) and not room.use_lift(p,-1)
assert not room.use_lift(p,0)
assert l["target"]==384
# X/Z controls cannot launch a locked cabin, and unrelated abilities remain available.
inp.pressed_set={"brace"}
assert not lp.controls(g)
assert l["target"]==384
# If the fight starts while descending, return safely to the boss floor.
l["riding"]=True;l["y"]=420;l["target"]=576
p.y=420-p.h
for _ in range(120):room.update_lifts(p,1/60)
assert l["y"]==384 and not l["riding"] and p.y+p.h==384
boss.dead=True
assert not lp.locked_near(room,p)
assert room.use_lift(p,1)
for _ in range(120):room.update_lifts(p,1/60)
assert l["y"]==576 and p.y+p.h==576
room._lift_boss=None
# Every generated shaft must be clear of chest and elixir spawn positions.
for n in range(len(LEVELS)):
    for seed in (1804,263,517):
        lv=build_level(n,seed)
        for i,l in enumerate(lv.lifts):
            for other in lv.lifts[i+1:]:
                assert l["x"]!=other["x"] or l["low"]<other["high"] or other["low"]<l["high"]
        assert all(not lp.shaft(lv,x,y) for ch,x,y,_ in lv.spawns if ch in ("W","H"))
k=Knight(200,384,"knight");k.state="recover";k.st=.36
g=SimpleNamespace(player=SimpleNamespace(cx=300,cy=k.cy),room=room)
k.ai(.4,g)
assert k.state=="idle" and k.cool==.65
pygame.quit()
print("Lift tests: shared cabin and intermediate stops, calling, X/Z control, 24 shaft-free maps and knight cooldown passed.")
