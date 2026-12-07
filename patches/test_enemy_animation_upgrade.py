"""Actual-engine animation regression, not concept art."""
import os
os.environ["SDL_VIDEODRIVER"]="dummy"
os.environ["SDL_AUDIODRIVER"]="dummy"
from pathlib import Path
from types import SimpleNamespace
import pygame
from deepcells.game import Game
from deepcells import entities as E, pixel_enemies as PX, enemy_animation_upgrade as AU
from deepcells import sprites as SPR
old=pygame.display.set_mode
pygame.display.set_mode=lambda size,flags=0,*a,**kw:old(size,0)
g=Game();pygame.display.set_mode=old
out=Path("m0-preview");out.mkdir(exist_ok=True)
g.load_level(0);g.mode="play"
# Inspect all original clip frames and render each role with the actual renderer.
classes=("Archer","Knight","Golem","Mage","Minotaur","Ogre","Flyer","Spider","Slime","Skeleton")
for cls in classes:
    e=getattr(E,cls)(480,310,("m0",cls))
    name=PX.SPECIES[cls];clips=PX.INDEX[name]
    for role,count in clips.items():
        frames=SPR.strip("pixel/%s_%s.png"%(name,role),128)
        assert count<=len(frames) and all(f.get_bounding_rect().w>0 for f in frames[:count]),(cls,role)
        assert len({pygame.image.tobytes(f,"RGBA") for f in frames[:count]})>1,(cls,role)
    sheet=pygame.Surface((960,300));sheet.fill((23,29,39))
    for j,state in enumerate(("idle","walk","windup","attack","recover","hurt")):
        e.state="idle" if state in ("walk","hurt") else state
        e.vx=75 if state=="walk" else 0;e.st=.5
        e.flash=.12 if state=="hurt" else 0.
        e._pixel_hurt_until=e.t+.28 if state=="hurt" else 0.
        e._m0_state=None;AU.track(e)
        e.st=.23;e.t+=.24
        if cls in AU.RANGED and state=="attack":
            e.state="idle";AU.fired(e);e.t+=.19
        role,idx=AU.sample(e,name,clips)
        assert role in clips and 0<=idx<clips[role]
        e.x=80+j*160-e.w/2;e.y=224-e.h
        e.render(sheet,(0,0))
        label=g.f_small.render(state,True,(226,215,186));sheet.blit(label,(j*160+24,254))
    pygame.image.save(sheet,str(out/(cls+".png")))
# Verify release advances only after actual firing (cancelled windup returns idle).
e=E.Archer(480,310,("m0","shot"))
e.state="windup";e.st=.55;AU.track(e)
e.st=.1;e.t+=.45
assert AU.sample(e,"archer",PX.INDEX["archer"])[1]>=3
e.state="idle";e.vx=0;AU.track(e)
assert AU.sample(e,"archer",PX.INDEX["archer"])[0]=="idle"
AU.fired(e);first=AU.sample(e,"archer",PX.INDEX["archer"])
e.t+=.27;last=AU.sample(e,"archer",PX.INDEX["archer"])
assert first==("attack",4) and last[0]=="attack" and last[1]>first[1]
shot_face=e.face;e.face=-shot_face
assert AU.facing(e,"attack")==shot_face
e.t+=.25;assert AU.sample(e,"archer",PX.INDEX["archer"])[0]=="idle"
# The goblin atlas uses its actual two hurt frames rather than a static idle.
for cls in AU.GOBLIN:
    e=getattr(E,cls)(480,310,("m0",cls))
    e.state="idle";e.flash=.12;e._pixel_hurt_until=e.t+.28
    assert AU.goblin_pose(e)==(3,0)
    e.t+=.20;e.flash=0.
    assert AU.goblin_pose(e)==(3,1)
# Old species retain their own strips; test all poses and bounded defeat animation.
for cls in AU.LEGACY:
    e=getattr(E,cls)(480,310,("m0",cls))
    sheet=pygame.Surface((960,300));sheet.fill((23,29,39))
    for j,state in enumerate(("idle","walk","windup","attack","recover","hurt")):
        e.state="idle" if state in ("walk","hurt") else state
        e.vx=80 if state=="walk" else 0;e.flash=.1 if state=="hurt" else 0.
        e.st=.5;e._m0_state=None;AU.track(e);e.st=.22;e.t+=.24
        e.x=80+j*160-e.w/2;e.y=224-e.h
        e.render(sheet,(0,0));label=g.f_small.render(state,True,(226,215,186));sheet.blit(label,(j*160+24,254))
    c=AU.LegacyDefeat(e);c.update(.4,g);c.draw(sheet,(0,0));assert not c.dead
    c.update(.8,g);assert c.dead
    pygame.image.save(sheet,str(out/(cls+".png")))
# Actual in-world archer. No synthetic image generation.
g.fade=0.;g.iris=None
e=next((x for x in g.enemies if isinstance(x,E.Archer)),None)
if e is None:e=g.spawn_enemy(E.Archer,g.player.cx+110,g.player.y+g.player.h,("m0","preview"))
g.player.x=e.cx-100;g.player.y=e.y+e.h-g.player.h
g.update_camera(0,snap=True);g.room_title_t=0.
e.state="windup";e.st=.55;e._m0_state=None;AU.track(e);e.st=.2;e.t+=.35
g.draw();pygame.image.save(g.screen,str(out/"arquer-mapa.png"))
pygame.quit()
print("M0: 10 authored animation sets, eight legacy species, all role bounds, visible clips and explicit release verified.")
