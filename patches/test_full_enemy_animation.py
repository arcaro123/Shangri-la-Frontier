"""Exercise production render paths, including guards, and record actual selected roles."""
import os
os.environ["SDL_VIDEODRIVER"]="dummy";os.environ["SDL_AUDIODRIVER"]="dummy"
import pygame
from pathlib import Path
from deepcells.game import Game
from deepcells import entities as E, minibosses as M, pixel_enemies as PX, full_enemy_animation as A
old=pygame.display.set_mode
pygame.display.set_mode=lambda size,flags=0,*a,**kw:old(size,0)
g=Game();pygame.display.set_mode=old
out=Path("animation-review");out.mkdir(exist_ok=True)
g.load_level(0);g.mode="play"
# Every authored source clip remains present. Check actual draw dispatch instead
# of merely asking the pure selector for a frame.
names=("Archer","Knight","Golem","Mage","Minotaur","Ogre","Flyer","Spider","Slime","Skeleton")
calls=[];original=PX.draw_frame
def trace(s,cam,name,role,idx,*a,**kw):
    calls.append((name,role,idx))
    return original(s,cam,name,role,idx,*a,**kw)
PX.draw_frame=trace
for cls in names:
    e=getattr(E,cls)(480,310,("review",cls));name=PX.SPECIES[cls]
    sheet=pygame.Surface((960,300));sheet.fill((23,29,39))
    # These are isolated renderer states, not claimed to be a full playthrough.
    for j,(state,vx,role) in enumerate((("idle",0,"idle"),("idle",85,"walk"),("windup",0,"attack"),("attack",0,"attack"),("stagger",0,"hurt"))):
        e.state=state;e.vx=vx;e.vy=0;e.st=.6;e.on_ground=True
        e._m0_state=None;e._pixel_hurt_until=0.;e.flash=0.;e._full_walk=.63
        e._ogre_attack="swipe"
        e.x=80+j*180-e.w/2;e.y=224-e.h
        if state=="stagger":e._pixel_hurt_until=e.t+.14
        calls.clear();e.render(sheet,(0,0))
        assert calls and calls[-1][:2]==(name,role),(cls,state,calls)
        assert 0<=calls[-1][2]<PX.INDEX[name][role]
        im=g.f_small.render(role,True,(226,215,186));sheet.blit(im,(j*180+30,254))
    pygame.image.save(sheet,str(out/(cls+".png")))
PX.draw_frame=original
for cls,name in A.BOSS_SHEETS.items():
    e=getattr(M,cls)(480,310,("review",cls))
    e.awake=True;e.on_ground=True;e.state="idle";e.vx=e.vy=0
    e._full_tell=.8;e._pixel_hurt_until=0.
    assert PX.SPECIES[cls]==name
    sheet=pygame.Surface((960,300));sheet.fill((23,29,39))
    for j,role in enumerate(("idle","walk","attack","hurt")):
        e.x=110+j*240-e.w/2;e.y=234-e.h
        e.tele=.4 if role=="attack" else 0.
        e.vx=75 if role=="walk" else 0.
        e._pixel_hurt_until=e.t+.15 if role=="hurt" else 0.
        assert A.boss_pose(e,name)[0]==role,(cls,role,A.boss_pose(e,name))
        e.render(sheet,(0,0))
        im=g.f_small.render(role,True,(226,215,186));sheet.blit(im,(j*240+35,258))
    # Verify a real death object receives the same material and full sheet.
    d=PX.PixelDeath(e,name);assert d._full_boss_material==cls
    assert PX.INDEX[name]["death"]>=9
    for _ in range(6):d.update(.05,g);d.draw(sheet,(0,0))
    pygame.image.save(sheet,str(out/(cls+".png")))
    # Attack phase progression is driven by actual telegraph and action clocks.
    e.tele=.75;e._full_tell=.8;e._pixel_hurt_until=0.
    start=A.boss_pose(e,name);e.tele=.1;end=A.boss_pose(e,name)
    assert start[0]==end[0]=="attack" and start[1]<end[1]
    e.tele=0.;e.swing=.2;A.pulse(e);start=A.boss_pose(e,name)
    e.t+=.25;end=A.boss_pose(e,name)
    assert start[0]==end[0]=="attack" and start[1]<end[1]
assert A.material_frame.cache_info().currsize<=180
# Use actual generated arenas and run the real AI/physics to verify multiple
# selected frames, not merely a manually positioned sprite.
from deepcells import guardian_challenges as C
g.load_hub();g.mode="pause"
for key,*_ in C.roster():g.meta["bestiary"][key]={"seen":True,"kills":1,"variants":["Guardià"]}
C.open_menu(g)
for i,(key,*_) in enumerate(C.roster()):
    if key not in A.BOSS_SHEETS:continue
    assert C.start(g,i),key
    boss=g._n4_boss;g.player.hp=g.player.max_hp=10000
    seen=set()
    for _ in range(420):
        g.update(1/60)
        if not C.active(g):break
        seen.add(A.boss_pose(boss,A.BOSS_SHEETS[key]))
        if len([v for v in seen if v[0]=="attack"])>=3:
            g.fade=0.;g.iris=None;g.draw()
            pygame.image.save(g.screen,str(out/(key+"-arena.png")))
            break
    assert any(v[0]=="attack" for v in seen), (key,seen)
    assert len([v for v in seen if v[0]=="attack"])>=3,(key,seen)
    if C.active(g):C.finish(g,"abandon")
pygame.quit()
print("Animation review: ten supplied sheet sets, five guardian adapters, actual draw dispatch, real arena AI, and matching defeat material.")
