"""Test M1 through the real Game and Proj methods, not a mock renderer."""
import os
os.environ["SDL_VIDEODRIVER"]="dummy"
os.environ["SDL_AUDIODRIVER"]="dummy"
from types import SimpleNamespace
from pathlib import Path
import pygame
from deepcells.game import Game
from deepcells.entities import Proj,Archer
from deepcells import combat_flow as CF
old=pygame.display.set_mode
pygame.display.set_mode=lambda size,flags=0,*a,**kw:old(size,0)
g=Game();pygame.display.set_mode=old
g.load_level(0);g.mode="play";g.fade=0.;g.iris=None
g.player.dead=False
# The real update consumes no input during hitstop; M1 retains short presses.
g.hitstop=.045
g.inp.pressed_set={"attack2","jump"}
g.update(.016)
assert set(g._flow_inputs)=={"attack2","jump"}
g.inp.clear();g.real_t+=.033
g.hitstop=0.
CF.consume(g)
assert g.inp.pressed("attack2") and g.inp.pressed("jump")
CF.consume(g);assert not g._flow_inputs
g.hitstop=.04;g.inp.pressed_set={"attack"};CF.capture(g)
g.inp.pressed_set={"attack2"};CF.consume(g)
assert "attack" not in g.inp.pressed_set
g.inp.pressed_set={"jump"};CF.capture(g)
g.real_t+=.25;g.inp.clear();CF.consume(g);assert not g.inp.pressed_set
g.hitstop=.5;g.inp.pressed_set={"dash"};CF.capture(g);assert not g._flow_inputs
g.hitstop=.04;CF.capture(g);g.mode="pause";CF.input_scope(g);assert not g._flow_inputs
g.mode="play";g.inp.clear();g.hitstop=0.
# Use the actual projectile collision logic, with an isolated wall and target.
class Room:
    def solid_px(self,x,y):return 64<=x<96
class TestGame:
    def __init__(self):
        self.room=Room();self.fx=[];self.enemies=[];self.impacts=[]
        self.opts={"particles":False}
        self.hits=0
        self.player=SimpleNamespace(hurtbox=lambda:(43,90,9,20),hurt=self.hurt)
    def hurt(self,*a,**kw):self.hits+=1;return True
    def add_hitstop(self,t):pass
tg=TestGame()
p=Proj(0,100,1500,0,10,8,2,True,(226,183,120),1,kind="arrow")
p.update(.075,tg)
assert p.dead and tg.hits==1 and p.x<64,(p.x,tg.hits)
tg.player.hurtbox=lambda:(130,90,9,20)
p=Proj(0,100,1500,0,10,8,2,True,(226,183,120),1,kind="arrow")
p.update(.075,tg);assert p.dead and 64<=p.x<96 and tg.hits==1
tg.player.hurtbox=lambda:(43,90,50,20)
tg.room.solid_px=lambda x,y:False
p=Proj(0,100,1500,0,10,8,2,True,(226,183,120),1,kind="arrow",pierce=True)
p.update(.075,tg)
assert not p.dead and tg.hits==2 and abs(p.x-112.5)<.001
assert abs(p.life-.925)<.001 and len(p._flow_trail)<=6
# Pure path endpoint is invariant across directions and curved-flight velocity.
for vx,vy in ((1000,0),(-900,700),(0,-1100),(0,0)):
    points=list(CF.path(12,40,vx,vy,.075))
    assert len(points)<=20 and points[-1]==(12+vx*.075,40+vy*.075)
from deepcells.sound import EVENT_GROUP
assert CF.allow_preempt("hit",2,"shoot",1,.020,EVENT_GROUP)
assert not CF.allow_preempt("shoot",1,"hit",2,.2,EVENT_GROUP)
assert not CF.allow_preempt("hit",2,"hit",2,.3,EVENT_GROUP)
# Capture the actual world renderer with real projectile motion.
out=Path("m1-preview");out.mkdir(exist_ok=True)
g.room_title_t=0.;g.update_camera(0,snap=True)
g.projs=[]
for i,(kind,color) in enumerate((("arrow",(232,196,128)),("ice",(150,225,255)),("veri",(120,230,92)),("bolt",(65,155,255)))):
    px,py=g.player.cx+35,g.player.cy-50+i*25
    pr=Proj(px,py,450,0,18,12,2,False,color,2,kind=kind)
    for x,y in CF.path(px-44,py,450,0,44/450):
        pr.x,pr.y=x,y;CF.remember(pr)
    g.projs.append(pr)
g.draw();pygame.image.save(g.screen,str(out/"projectils-mapa.png"))
surf=pygame.Surface((480,260));surf.fill((24,29,39))
for i,pr in enumerate(g.projs):
    oldx,oldy=pr.x,pr.y
    pr.draw(surf,(oldx-320,oldy-(45+i*54)))
pygame.image.save(surf,str(out/"projectils-detall.png"))
pygame.quit()
print("M1 passed: real Game short-pause input, latest weapon, expiry, long pause, wall and target sweep, piercing hit once, invariant endpoint, exclusive audio priority and render.")
