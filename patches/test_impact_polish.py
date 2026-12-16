import os
os.environ["SDL_VIDEODRIVER"]="dummy"
os.environ["SDL_AUDIODRIVER"]="dummy"
import pygame
from pathlib import Path
from types import SimpleNamespace
pygame.init();pygame.display.set_mode((960,540))
from deepcells import impact_polish as ip
from deepcells.entities import Archer,Knight,Golem,Walker
from deepcells.game import Game
old=pygame.display.set_mode
pygame.display.set_mode=lambda size,flags=0,*a,**kw:old(size,0)
g=Game();pygame.display.set_mode=old
g.seed=1804;g.load_level(0);g.mode="play"
g.opts["particles"]=True
g.fx=[];g.impacts=[]
for cls,mat in ((Archer,"creature"),(Knight,"metal"),(Golem,"stone"),(Walker,"creature")):
    e=cls(240,320,"preview")
    assert ip.material(e)==mat
    ip.impact(g,e,1,25)
assert len(g.fx)>0 and all(len(f)==10 for f in g.fx)
assert len(g.fx)<=200
s=pygame.Surface((480,360))
for f in g.fx:ip.draw_particle(s,f,(0,0))
assert s.get_bounding_rect().width>0
for _ in range(150):ip.impact(g,e,1,25)
assert len(g.fx)<=200
a=Archer(g.player.cx+68,g.player.y+g.player.h,"archer-death-test")
g.enemies.append(a)
a.hp=1
a.hit(5,1,0,g)
assert a.dead
assert g.hitstop==0.
# All original impact-pause requests now preserve the simulation clock,
# including the former half-second guardian victory pause.
for duration in (.03,.05,.06,.10,.20,.50):
    g.add_hitstop(duration);assert g.hitstop==0.
assert g.slowmo==0.
# Advance actual engine frames during the real archer defeat animation.
# The world and player time must continue, not freeze on the hit.
before=g.run_time
for _ in range(3):g.step(1/60)
assert g.run_time>=before+.049
assert g.hitstop==0.
c=next(o for o in g.corpses if isinstance(o,ip.ArcherDefeat))
assert len(c.indices)>1
out=Path("impact-preview");out.mkdir(exist_ok=True)
for label,t in (("archer-start",0),("archer-middle",c.duration*.5),("archer-final",c.duration+.3)):
    c.t=t
    g.draw()
    pygame.image.save(g.screen,str(out/(label+".png")))
assert not c.dead
c.t=c.duration+1.3
assert c.dead
# Render every new spell through the real Proj.draw method.
from deepcells.entities import Proj
cases=[("fire",(255,150,40),"fire"),("ice",(150,225,255),"ice"),("veri",(130,235,90),"veri"),("bolt",(60,130,255),"bolt"),("bullet",(180,110,255),"rune"),("bullet",(240,220,170),"arcane")]
images=[]
for kind,color,expected in cases:
    pr=Proj(64,64,100,0,22,22,5,False,color,2,kind=kind)
    assert ip.spell_shape(pr)==expected
    before=pr.box()
    surf=pygame.Surface((128,128))
    pr.draw(surf,(0,0))
    assert surf.get_bounding_rect().width>15
    images.append(pygame.image.tobytes(surf,"RGB"))
    pr.vx,pr.vy=0,-100
    pr.draw(surf,(0,0))
    assert pr.box()==before
assert len(set(images))==len(cases)
for kind in ("arrow","quarrel","bomb","wave"):
    pr=Proj(64,64,100,0,22,22,5,False,(255,150,40),2,kind=kind)
    assert ip.spell_shape(pr) is None
print("Spell visuals: six directional shapes, physical projectiles preserved, collision boxes unchanged.")
pygame.quit()
print("Impact polish: materials, particle budget, real Archer.hit death path and held final frame passed.")
