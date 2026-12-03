"""Actual runtime smoke tests for boss art, combat scripts, level route connectivity."""
import os
os.environ["SDL_VIDEODRIVER"]="dummy"
os.environ["SDL_AUDIODRIVER"]="dummy"
import pygame
from pathlib import Path
from types import SimpleNamespace
pygame.init();pygame.display.set_mode((960,540))
from deepcells import boss_art, boss_motion
from deepcells.bosses import DragonBoss,KingBoss
from deepcells.levels import build_level,LEVELS
from deepcells.expedition_features import generate
out=Path("boss-map-preview");out.mkdir(exist_ok=True)
assert boss_motion.N==24
for kind in ("dragon","king"):
    for role in boss_art.ROLES:
        for ph in (1,2,3):
            assert boss_motion.sheet(kind,ph,role).get_size()==(boss_motion.CELL[kind][0]*4,boss_motion.CELL[kind][1]*6)
            a=boss_art.frame(kind,role,0,ph,1);b=boss_art.frame(kind,role,8,ph,1)
            assert a.get_bounding_rect().width>80
            if role in ("idle","idle_alt","attack","attack_alt","windup","flight","phase","death"):
                assert pygame.image.tobytes(a,"RGBA")!=pygame.image.tobytes(b,"RGBA"),(kind,role,ph)
for n in range(len(LEVELS)):
    for seed in (1804,263):
        lv=build_level(n,seed)
        assert lv.layout_version==5
        reached={lv.main_route[0]}
        while True:
            new=reached|{b for a,b in lv.route_edges if a in reached}|{a for a,b in lv.route_edges if b in reached}
            if new==reached:break
            reached=new
        assert set(lv.route_points)<=reached
        assert len(lv.optional_rewards)<=2
        for x,y in lv.optional_rewards:
            assert lv.tile(x,y)=="#" and lv.tile(x,y-1)=="."
        assert sum(o["effect"]=="event" for o in generate(lv,seed,n))<=3
# Render the actual level and boss through the game's renderer.
from deepcells.game import Game
old=pygame.display.set_mode
pygame.display.set_mode=lambda size,flags=0,*a,**kw:old(size,0)
g=Game();pygame.display.set_mode=old
g.seed=1804
for n,cls in ((1,DragonBoss),(5,KingBoss)):
    g.load_level(n);g.mode="play"
    b=next(e for e in g.enemies if isinstance(e,cls))
    g.player.x=b.cx-100;g.player.y=b.floor_px-g.player.h
    g.update_camera(0,snap=True)
    g.fade=0.;g.room_title_t=0.;g.shake=0.;g.punch=0.
    b.on_ground=True
    if n==5:b.y=b.floor_px-b.h-75
    b.awake=True;g.boss=b;b.g=g
    for ph,ratio in ((1,1.),(2,.5),(3,.2)):
        b.hp=b.max_hp*ratio;b.tele=.45;b._tell_duration=.9
        b.pick();assert b.script is not None
        b._flow_sample=None
        # Initial generator step creates a valid preparation for each phase.
        assert next(b.script)>=0
        b.script=None;b.tele=.45
        b.tele=0.;b.swing=0.;b.t=.25
        g.draw()
        pygame.image.save(g.screen,str(out/("%s-phase-%d.png"%(cls.__name__,ph))))
        # Genuine gameplay render, sampled at the new pose states.
        b.tele=.38;b._tell_duration=.7;b.t=.50
        g.draw()
        pygame.image.save(g.screen,str(out/("%s-windup-%d.png"%(cls.__name__,ph))))
        b.tele=0.;b.swing=.22;b.t=.8
        g.draw()
        pygame.image.save(g.screen,str(out/("%s-attack-%d.png"%(cls.__name__,ph))))
    corpse=boss_art.Defeat(b);corpse.update(.7,g);corpse.draw(g.screen,g.last_cam)
    assert not corpse.dead
    corpse.update(2,g);assert corpse.dead
assert Path("assets/music/final_guardian.ogg").is_file()
pygame.quit()
print("Boss/map tests: both boss renderers and phases, defeat animations, 16 layouts, biome events and final music passed.")
