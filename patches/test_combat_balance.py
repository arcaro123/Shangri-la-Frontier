"""Regression test for real Enemy.hit and Ogre.ai."""
import os
os.environ["SDL_VIDEODRIVER"]="dummy"
os.environ["SDL_AUDIODRIVER"]="dummy"
import pygame
from types import SimpleNamespace
pygame.init();pygame.display.set_mode((960,540))
from deepcells.entities import Enemy,Ogre
from deepcells.weapons import WEAPONS,ART
from deepcells.rooms import Room
room=Room("test","test",40,12)
for y in range(10):room.grid[y]=["."]*40
for y in (10,11):room.grid[y]=["#"]*40
hits=[]
p=SimpleNamespace(cx=300.,cy=292.,hurtbox=lambda:(p.cx-10,270,20,50),hurt=lambda *a,**kw:hits.append(kw.get("source")))
g=SimpleNamespace(room=room,player=p,attackers=lambda e:0,alert_nearby=lambda e:None,burst=lambda *a:None,text=lambda *a:None,add_punch=lambda *a:None,add_shake=lambda *a:None,sfx=SimpleNamespace(play=lambda *a:None),on_enemy_dead=lambda *a:None)
e=Ogre(240,320,"test");e.on_ground=True
e.hit(1,1,1,g,("stun",))
assert e.stun==.48 and e._stun_guard==2.6
e.stun=.1
e.hit(1,1,1,g,("stun",))
assert e.stun==.1,"Stun refreshed"
e.stun=0
e.hit(1,1,1,g,("stun",))
assert e.stun==0,"Stun immunity ignored"
e._stun_guard=0;e.hit(1,1,1,g,("stun",));assert e.stun==.48
e.stun=0;e.state="idle";e.cool=0;e.ai(.01,g)
assert e.state=="windup" and e._ogre_attack=="swing"
e.ai(.41,g)
assert e.state=="slam" and hits and hits[-1].endswith("cop")
e.state="idle";e.cool=0;p.cx=430
e.ai(.01,g);assert e.state=="windup" and e._ogre_attack=="jump"
e.ai(.73,g);assert e.state=="leap"
assert len(WEAPONS)==19 and WEAPONS["maca"]["dmg"]==12
assert set(ART)==set(WEAPONS)
pygame.quit()
print("Combat: resistance, close-range ogre attack, leap and weapon data passed.")
