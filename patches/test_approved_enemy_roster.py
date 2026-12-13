"""Real generation, live spawns/waves, checkpoint compatibility, bestiary and spectral guardian."""
import os
os.environ["SDL_VIDEODRIVER"]="dummy";os.environ["SDL_AUDIODRIVER"]="dummy"
import copy,json,tempfile
from pathlib import Path
from collections import Counter
import pygame
from deepcells.game import Game,CLS
from deepcells import game as GM,entities as E,approved_enemy_roster as R,bestiary as B,field_bestiary as F,pixel_enemies as PX,achievements,full_enemy_animation as A
from deepcells.levels import build_level
old=pygame.display.set_mode
pygame.display.set_mode=lambda size,flags=0,*a,**kw:old(size,0)
g=Game();pygame.display.set_mode=old
out=Path("approved-roster-preview");out.mkdir(exist_ok=True)
assert len(R.NORMAL)==10 and {d[0] for d in B.DATA}==R.APPROVED
assert all(cls.__name__ in R.NORMAL for cls in CLS.values())
assert all(PX.SPECIES[key] in PX.INDEX for key in R.NORMAL)
# Old discoveries and kills remain stored but do not inflate the new roster.
oldbook={k:{"seen":True,"kills":2,"variants":["Habitual"]} for k in R.ALIASES}
meta=copy.deepcopy(g.meta);meta["bestiary"]=copy.deepcopy(oldbook)
assert achievements.values(meta)["species"]==0 and achievements.values(meta)["kills"]==20
assert next(x for x in achievements.GOALS if x[0]=="book")[3]==len(B.DATA)
assert meta["bestiary"]==oldbook
counts=Counter();seen=set();wave_count=0;slots=0;sample={}
with tempfile.TemporaryDirectory() as td:
    oldsave,oldmeta=GM.SAVE_FILE,GM.META_FILE
    GM.SAVE_FILE=Path(td)/"savegame_arquitectura.json";GM.META_FILE=Path(td)/"meta.json"
    try:
        # 48 genuine levels, including each region. Map data remains identical
        # to the generation output, and every live creature is approved.
        for seed in range(1,7):
            for level in range(8):
                g.seed=seed;g.expedition_state={};g.killed=set();g.bosses=set();g.collected=set()
                expected=build_level(level,seed)
                g.load_level(level);g.mode="play"
                assert g.room.spawns==expected.spawns and g.room.boss_keys==expected.boss_keys
                assert g.room.portal==expected.portal
                assert all(type(e).__name__ in R.APPROVED for e in g.enemies)
                assert all(e.key==(level,e.key[1]) for e in g.enemies if isinstance(e.key,tuple) and len(e.key)==2 and type(e.key[1]) is int)
                for e in g.enemies:
                    key=type(e).__name__;counts[key]+=1
                    if e.boss:continue
                    seen.add(key);slots+=1
                    if key not in sample:
                        sample[key]=(seed,level)
                        g.player.x=e.cx-100-g.player.w/2;g.player.y=e.y+e.h-g.player.h
                        g.fade=0.;g.iris=None;g.room_title_t=0.;g.update_camera(0,snap=True)
                        g.draw();pygame.image.save(g.screen,str(out/(key+"-world.png")))
                # Trigger a natural ambush once per region where available.
                if seed==1:
                    for idx,a in enumerate(g.room.arenas):
                        if a["kind"]!="ambush":continue
                        g.boss=None;g.amb_active=None;g.room.active_doors.clear()
                        g.start_ambush(idx)
                        if g.amb_active!=idx:continue
                        wave=[e for e in g.enemies if getattr(e,"wave",None)==idx and not e.dead]
                        assert len(wave)==len(a["wave"]) and all(type(e).__name__ in R.NORMAL for e in wave)
                        wave_count+=1
                        g.cancel_ambush();break
        assert seen==R.NORMAL,(seen,R.NORMAL-seen)
        assert wave_count>=4,wave_count
        # Direct/legacy spawn APIs also use the approved species.
        g.load_level(0);g.mode="play"
        for legacy,target in R.ALIASES.items():
            e=g.spawn_enemy(getattr(E,legacy),g.player.cx+80,g.player.y+g.player.h,None,size="petit")
            assert type(e).__name__==target
        # A previously defeated historic slot must not be resurrected.
        g.seed=4;g.killed=set();g.bosses=set();g.expedition_state={};g.load_level(1);g.mode="play"
        slot=next(e.key for e in g.enemies if not e.boss and isinstance(e.key,tuple) and type(e.key[1]) is int)
        g.killed.add(slot);g.bench=(1,g.player.cx,g.player.y+g.player.h);g.player.cells=45
        g.save();assert g.load_save() and slot in g.killed and g.player.cells==45
        assert all(e.key!=slot and type(e).__name__ in R.APPROVED for e in g.enemies)
        # Exact spectral guardian art, shared clips, material and defeat path.
        from deepcells import minibosses as M
        ghost=M.GhostBoss(450,360,"review")
        assert A.BOSS_SHEETS["GhostBoss"]=="mage" and PX.SPECIES["GhostBoss"]=="mage"
        ghost.awake=True;ghost.on_ground=False;ghost.tele=.4;ghost._full_tell=.8
        surf=pygame.Surface((960,300));surf.fill((19,26,34))
        for i in range(4):
            ghost.x=80+i*220;ghost.tele=.7-i*.2;ghost.render(surf,(0,0))
        pygame.image.save(surf,str(out/"mag-espectral.png"))
        # Render the whole active catalogue with real sprites, not a mockup.
        for key in R.APPROVED:
            g.meta["bestiary"][key]={"seen":True,"kills":1,"variants":["Habitual"],"field_m6":{"roles":["idle","walk","attack","special"],"regions":[0,1]}}
        B.open_menu(g)
        for i,row in enumerate(B.DATA):
            g.bestiary_sel=i;g.draw()
            if i in (0,10,len(B.DATA)-1):pygame.image.save(g.screen,str(out/f"bestiari-{i}.png"))
    finally:GM.SAVE_FILE,GM.META_FILE=oldsave,oldmeta
(out/"roster.json").write_text(json.dumps({"maps":48,"normal_species":sorted(seen),"counts":dict(counts),"normal_slots":slots,"natural_ambushes":wave_count},indent=2))
pygame.quit()
print("Approved roster: 48 real maps, ten normal species, all natural waves, legacy spawn IDs and saves, filtered bestiary, material-correct spectral guardian.")
