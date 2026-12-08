import os
os.environ["SDL_VIDEODRIVER"]="dummy";os.environ["SDL_AUDIODRIVER"]="dummy"
import json,copy
from pathlib import Path
import pygame
from deepcells.game import Game,SAVE_FILE,META_FILE
from deepcells import guardian_challenges as C
old=pygame.display.set_mode
pygame.display.set_mode=lambda size,flags=0,*a,**kw:old(size,0)
g=Game();pygame.display.set_mode=old
g.load_hub();g.mode="pause"
out=Path("n4-preview");out.mkdir(exist_ok=True)
rows=C.roster();assert len(rows)>=6
assert any(a=="challenge_n4" for _,a in g.menu_items())
g.do_menu("challenge_n4");assert g.mode=="challenge_menu"
g.draw();pygame.image.save(g.screen,str(out/"bloquejat.png"))
assert not C.start(g,0)
for key,*_ in rows:
    g.meta["bestiary"][key]={"seen":True,"kills":1,"variants":["Guardià"]}
g.save_meta()
def bytes_or_none(p):return p.read_bytes() if p.exists() else None
original_save=bytes_or_none(SAVE_FILE)
for i,(key,title,src,level,kind) in enumerate(rows):
    g._n4_select=i;g.draw()
    if i==0:pygame.image.save(g.screen,str(out/"menu.png"))
    meta=g.meta;player=g.player;room=g.room;checkpoint=copy.deepcopy(g.expedition_state)
    before=bytes_or_none(META_FILE)
    assert C.start(g,i),(key,level)
    assert C.active(g) and g.meta is not meta and g.player is not player
    assert len(g.enemies)==1 and type(g.enemies[0]).__name__==key
    assert not g.room.portal and not g.room.lifts and not g.opts["perma"]
    g.save();g.save_meta();g.record_expedition("win")
    assert bytes_or_none(SAVE_FILE)==original_save and bytes_or_none(META_FILE)==before
    g.fade=0.;g.iris=None
    for j in range(75):g.update(1/60)
    assert g._n4_boss.awake and g.boss is g._n4_boss
    g.draw();pygame.image.save(g.screen,str(out/(key+"-arena.png")))
    g.mode="pause";g.menu_sel=0;g.draw()
    if i==0:pygame.image.save(g.screen,str(out/"pausa.png"))
    g.mode="play";g._n4_time=15+i
    C.finish(g,"win")
    assert g.meta is meta and g.player is player and g.room is room and g.expedition_state==checkpoint
    assert C.info(meta,key)=={"attempts":1,"wins":1,"best_ms":15000+i*1000}
    assert bytes_or_none(SAVE_FILE)==original_save
    assert g.mode=="challenge_menu"
    if i==0:
        g.draw();pygame.image.save(g.screen,str(out/"resultat.png"))
        assert C.start(g,i);g._n4_time=20;C.finish(g,"loss")
        assert C.info(meta,key)=={"attempts":2,"wins":1,"best_ms":15000}
        assert C.start(g,i);C.finish(g,"abandon")
        assert C.info(meta,key)["attempts"]==2
        assert C.start(g,i);g._n4_time=10;C.finish(g,"win")
        assert C.info(meta,key)["best_ms"]==10000
assert bytes_or_none(SAVE_FILE)==original_save
pygame.quit()
print("N4: all available real arenas, discovery gate, fixed kit, actual guardian activation, save isolation, return, victory/loss/abandon records.")
