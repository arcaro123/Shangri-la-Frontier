"""N10: actual legacy checkpoint restore and current run recovery; HUD spacing."""
import os
os.environ["SDL_VIDEODRIVER"]="dummy";os.environ["SDL_AUDIODRIVER"]="dummy"
import json,copy,tempfile
from pathlib import Path
import pygame
from deepcells import game as GM,persistence as P,recovery as R,guardian_challenges as C
from deepcells.game import Game
old=pygame.display.set_mode
pygame.display.set_mode=lambda size,flags=0,*a,**kw:old(size,0)
g=Game();pygame.display.set_mode=old
out=Path("n10-preview");out.mkdir(exist_ok=True)
# Use isolated paths so a regression cannot modify the other tests' fixtures.
with tempfile.TemporaryDirectory() as td:
    old_save,old_meta=GM.SAVE_FILE,GM.META_FILE
    GM.SAVE_FILE=path=Path(td)/"savegame_arquitectura.json";GM.META_FILE=Path(td)/"meta.json"
    try:
        g.seed=514;g.load_level(0);g.mode="play";g.player.cells=31
        g.bench=(0,g.player.cx,g.player.y+g.player.h)
        g.save();assert path.exists()
        current=json.loads(path.read_text())
        assert R.usable(path,current)
        # A previous-layout checkpoint with only originally required fields.
        legacy={k:copy.deepcopy(current[k]) for k in ("seed","weapons","skills","max_hp","max_flasks","cells","cur","dmg_lvl","collected","killed","bosses","bench","playtime")}
        legacy["layout"]=P.LAYOUT_VERSION-1
        path.write_text(json.dumps(legacy))
        assert g.load_save() and g.seed==514 and g.player.cells==31
        assert g.player.weapons==legacy["weapons"] and g.player.skills==legacy["skills"]
        P.remove_save(path)
        # A complete current save, then a later valid generation.
        current["cells"]=41;P.write_json(path,current)
        P.write_json(path,dict(current,cells=52))
        previous=R.backup(path).read_bytes()
        for corrupt in (dict(current,weapons=["unknown","invalid"]),dict(current,bench=[0,"x",0]),dict(current,cells="broken"),dict(current,explored=["not-hex"]),dict(current,ammo={"arc":"broken"})):
            path.write_text(json.dumps(corrupt))
            assert not R.usable(path,corrupt)
            assert g.load_save() and g.player.cells==41
            assert R.backup(path).read_bytes()==previous
        P.write_json(path,dict(current,cells=53))
        assert R.read(path)["cells"]==53
        # Real campaign checkpoint must be byte-identical across practice.
        before=path.read_bytes();g.load_hub();g.mode="pause"
        key=C.roster()[0][0];g.meta["bestiary"][key]={"seen":True,"kills":1,"variants":["Guardià"]}
        C.open_menu(g);assert C.start(g,0)
        g.save();g.save_meta();g._n4_time=9.0;C.finish(g,"win")
        assert path.read_bytes()==before
        assert g.load_save() and g.player.cells==53
        # Distinguish the two HUD labels by their actual rendered rectangles.
        g.fade=0.;g.iris=None;g.room_title_t=0.;g.boss_title=("",0.)
        records=[]
        old_text=g.draw_text
        def draw_text(text,font,color,x,y,center=False,shadow=True,right=False):
            if text.startswith("Fragments:") or "Mapa complet" in text:
                w,h=font.size(text);left=x-w if right else x-w//2 if center else x
                records.append((text,pygame.Rect(left,y,w,h)))
            return old_text(text,font,color,x,y,center,shadow,right)
        g.draw_text=draw_text;g.draw()
        assert len(records)==2,records
        assert not records[0][1].colliderect(records[1][1]),records
        pygame.image.save(g.screen,str(out/"hud-final.png"))
        g.draw_text=old_text
        P.remove_save(path);assert not path.exists() and not R.backup(path).exists()
    finally:GM.SAVE_FILE,GM.META_FILE=old_save,old_meta
pygame.quit()
print("N10: real old-layout load, five semantic corruption recoveries, campaign byte isolation after practice, minimap labels and deletion verified.")
