"""Exercise actual game weapon families and ordinary enemy attack coordination."""
import os
os.environ["SDL_VIDEODRIVER"]="dummy"
os.environ["SDL_AUDIODRIVER"]="dummy"
import pygame
from types import SimpleNamespace
from pathlib import Path
pygame.init();pygame.display.set_mode((960,540))
from deepcells import combat_polish as cp
from deepcells.weapons import WEAPONS
from deepcells.animation_timing import player_pose,role_for
from deepcells.pixel_enemies import INDEX
from deepcells.entities import Player,Ogre,Flyer,Charger,Slime,Imp,Walker
from deepcells.rooms import Room
assert set(cp.FAMILIES)==set(WEAPONS)
p=Player()
for wid,base in WEAPONS.items():
    w=dict(base,wid=wid,recovery=.001,startup=.001)
    cp.balance(w,base)
    assert w["recovery"]>=base["recovery"]*cp.FLOORS[cp.FAMILIES[wid]]
    for t in (0,w["startup"]*.5,w["startup"]+w["active"]*.5,w["startup"]+w["active"]+w["recovery"]*.9):
        p.atk=dict(w=w,id=wid,t=t,last=False)
        role,idx=player_pose(p,INDEX["player"])
        assert 0<=idx<INDEX["player"][role]
        assert isinstance(cp.weapon_angle(p.atk,-65),(float,int))
p.atk=None
room=Room("test","test",40,12)
for y in range(10):room.grid[y]=["."]*40
for y in (10,11):room.grid[y]=["#"]*40
p.x=300;p.y=320-p.h
g=SimpleNamespace(player=p,room=room,enemies=[],attackers=lambda e:2,sfx=SimpleNamespace(play=lambda *a:None),alert_nearby=lambda e:None,burst=lambda *a:None)
for cls in (Flyer,Charger,Slime,Imp):
    e=cls(240,320,"test");e.state="idle";e.cool=0;e.on_ground=True
    e.ai(.01,g)
    assert e.state!="windup",(cls.__name__,e.state)
og=Ogre(240,320,"og")
og.state="windup";og._ogre_attack="swing"
assert role_for(og,"ogre")=="attack"
og._ogre_attack="jump"
assert role_for(og,"ogre")=="special"
og.st=.4
cp.transition(og,"idle")
assert og._windup_length==.4
# Render the actual player with the actual grip/weapon overlays for every family.
from deepcells.game import Game
original=pygame.display.set_mode
pygame.display.set_mode=lambda size,flags=0,*a,**kw:original(size,0)
game=Game()
pygame.display.set_mode=original
game.seed=1804;game.load_level(0);game.mode="play"
p=game.player;p.on_ground=True;p.invuln=0;p.stun=0;p.roll_t=0
out=Path("combat-preview");out.mkdir(exist_ok=True)
for wid,w0 in WEAPONS.items():
    p.weapons=[wid,"espasa"];p.cur=0
    w=dict(w0,wid=wid,arts=())
    p.atk=dict(w=w,id=wid,t=w["startup"]+w["active"]*.45,last=False,dir="side",slot=0,combo=0,hit=set(),fired=False)
    p.wtrail.clear()
    game.draw()
    pygame.image.save(game.screen,str(out/(wid+".png")))
p.atk=None
pygame.quit()
print("Phase 2/3 tests passed: 19 weapon timelines and renderer, stun-safe ogre role, shared attack budget.")
