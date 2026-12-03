"""Record actual animation from a controlled boss encounter, not a mockup."""
import os,math,random
os.environ["SDL_VIDEODRIVER"]="dummy";os.environ["SDL_AUDIODRIVER"]="dummy"
import pygame
from pathlib import Path
from PIL import Image
pygame.init();pygame.display.set_mode((960,540))
from deepcells.game import Game,VW,VH
from deepcells.bosses import DragonBoss,KingBoss
from deepcells import boss_motion
old=pygame.display.set_mode
pygame.display.set_mode=lambda size,flags=0,*a,**kw:old(size,0)
g=Game();pygame.display.set_mode=old
out=Path("boss-flow-preview");out.mkdir(exist_ok=True)
random.seed(317)
for n,cls,filename in ((1,DragonBoss,"drac"),(5,KingBoss,"rei")):
    g.seed=1804;g.load_level(n);g.mode="play"
    b=next(e for e in g.enemies if isinstance(e,cls))
    g.enemies=[b];g.boss=b;b.g=g;b.awake=True
    b.hp=b.max_hp*(.5 if n==1 else .2)
    b._visual_phase=b.phase();b.intro=1.;b.idle_t=.85
    g.player.x=b.cx-150;g.player.y=b.floor_px-g.player.h
    g.player.invuln=100
    b.on_ground=True
    if n==5:b.y=b.floor_px-b.h-75
    g.fade=0.;g.room_title_t=0.;g.shake=0.;g.punch=0.
    g.update_camera(0,snap=True)
    frames=[];history=[];roles=set()
    # Engine updates the real boss and projectiles, and renders the real arena.
    for i in range(600):
        dt=1/60
        g.real_t+=dt
        b.update(dt,g)
        g.update_fx(dt)
        for obj in list(g.projs)+list(g.hazards):obj.update(dt,g)
        g.projs=[p for p in g.projs if not p.dead]
        g.hazards=[p for p in g.hazards if not p.dead]
        if b.last and (not history or history[-1]!=b.last.__name__):history.append(b.last.__name__)
        roles.add(boss_motion.state(b)[0])
        if i%3==0:
            g.cam[0]+=(max(0.,min(g.room.w*32-VW,(b.cx+g.player.cx)*.5-VW*.5))-g.cam[0])*.18
            g.cam[1]+=(max(0.,min(g.room.h*32-VH,b.floor_px-VH*.86))-g.cam[1])*.18
            g.shake=0.;g.punch=0.
            g.draw()
            s=g.screen
            img=Image.frombytes("RGB",s.get_size(),pygame.image.tobytes(s,"RGB"))
            img.thumbnail((720,405),Image.Resampling.NEAREST)
            frames.append(img)
    assert history,(filename,history)
    assert len(roles)>=3,(filename,roles)
    print(filename,history,sorted(roles))
    frames[0].save(out/(filename+".gif"),save_all=True,append_images=frames[1:],duration=50,loop=0,disposal=2,optimize=True)
    frames[len(frames)//2].save(out/(filename+".png"))
pygame.quit()
print("Boss movement previews recorded from real arena updates.")
