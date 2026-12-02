"""Run gameplay checks using the original Room and real enemy collision physics."""
import os
os.environ["SDL_VIDEODRIVER"]="dummy"
os.environ["SDL_AUDIODRIVER"]="dummy"
import pygame
from types import SimpleNamespace
pygame.init();pygame.display.set_mode((960,540))
from deepcells.entities import Walker,Archer,Charger
from deepcells.rooms import Room
from deepcells import pack_ai as ai
from deepcells.settings import TILE
room=Room("test","test",40,18)
for y in range(18):room.grid[y]=["."]*40
for y in (12,13,14,15,16,17):room.grid[y]=["#"]*40
p=SimpleNamespace(cx=300.,cy=260.,dead=False,atk=None,hurtbox=lambda:(284,232,32,56))
g=SimpleNamespace(player=p,room=room,attackers=lambda e:0,alert_nearby=lambda e:None,burst=lambda *a:None,enemies=[])
e=Walker(240,384,"jump");e.on_ground=True
# One-way platform 64 pixels above the floor; jumping should find its top.
for x in range(8,15):room.grid[10][x]="="
p.cx=330;p.cy=320-e.h/2
choice=ai.plan(e,room,p.cx,p.cy)
assert choice and choice[1]<0,choice
for i in range(90):
    g._enemy_ai_active=(e,);g._pursuit_budget=3
    e.update(1/60,g)
    if e.on_ground and e.y+e.h<350:break
assert e.on_ground and e.y+e.h<=320.05,(e.x,e.y,e.vy,e.state)
# Now pursue down through the same one-way platform.
e.x=330-e.w/2;e.y=320-e.h;e.vx=e.vy=0.;e.on_ground=True;e.jump_cd=0;e._pursuit_motion=None;e._next_path=0.
p.cx=330;p.cy=384-e.h/2
choice=ai.plan(e,room,p.cx,p.cy)
assert choice and choice[2],choice
for i in range(90):
    g._pursuit_budget=3;e.update(1/60,g)
    if e.on_ground and e.y+e.h>350:break
assert e.on_ground and abs(e.y+e.h-384)<.05,(e.x,e.y,e.vy)
# Vision is blocked by a real solid wall.
e=Walker(240,384,"vision");e.on_ground=True;p.cx=410;p.cy=e.cy
for y in range(4,12):room.grid[y][10]="#"
assert not ai.visible(e,g)
g._pursuit_budget=3
assert not ai.update(e,g,1/60)
for y in range(4,12):room.grid[y][10]="."
# Recover once, with a genuine period of vulnerability and no full heal.
e=Walker(240,384,"heal");e.on_ground=True;e._social_style="heal";e.hp=e.max_hp*.22
p.cx=270;p.cy=e.cy;g._enemy_ai_active=(e,)
assert ai.update(e,g,.01) and e._tactic=="retreat"
p.cx=470
assert ai.update(e,g,.01) and e._tactic=="heal"
old=e.hp
for i in range(15):ai.update(e,g,.1)
assert old<e.hp<=e.max_hp*.58+.001
e.hp=e.max_hp*.15
assert not ai.begin_retreat(e,g)
# A scout seeks nearby allies and recruits at most two, with no new spawns.
e=Walker(250,384,"rally");e.on_ground=True;e._social_style="rally";e.hp=e.max_hp*.25
a=Archer(420,384,"a");b=Walker(440,384,"b");c=Charger(450,384,"c")
p.cx=200;p.cy=e.cy;g._enemy_ai_active=(e,a,b,c);g._pursuit_budget=3
assert ai.update(e,g,.01) and e._rally_target is not None
e.x=400-e.w/2
assert ai.update(e,g,.01)
assert sum(getattr(x,"_rally_leader",None) is e for x in (a,b,c))==2
pygame.quit()
print("Pack AI passed: physical ascent and descent, blocked vision, limited healing, two-ally rally.")
