import os
os.environ["SDL_VIDEODRIVER"]="dummy";os.environ["SDL_AUDIODRIVER"]="dummy"
from pathlib import Path
from types import SimpleNamespace
import pygame
from deepcells.game import Game
from deepcells import field_bestiary as F,bestiary as B,entities as E
old=pygame.display.set_mode
pygame.display.set_mode=lambda size,flags=0,*a,**kw:old(size,0)
g=Game();pygame.display.set_mode=old
g.load_level(0);g.mode="play";g.meta["bestiary"]={}
out=Path("m6-preview");out.mkdir(exist_ok=True)
g.fade=0.;g.iris=None
B.open_menu(g);g.draw();pygame.image.save(g.screen,str(out/"desconegut.png"))
g.mode="play"
# Sight and range gates use actual game observer and an isolated terrain line.
e=E.Archer(g.player.cx+40,g.player.y+g.player.h,("m6","archer"))
e.vx=e.vy=0;e.state="idle";e.dead=False
room=g.room;g.room=SimpleNamespace(line_clear=lambda *args:False)
B.observe(g,[e]);assert "Archer" not in g.meta["bestiary"]
g.room=SimpleNamespace(line_clear=lambda *args:True)
B.observe(g,[e]);entry=g.meta["bestiary"]["Archer"]
assert entry["seen"] and F.available("Archer",entry)==("idle",)
assert entry["field_m6"]["regions"]==[0]
e.state="idle";e.vx=50;B.observe(g,[e]);assert "walk" in entry["field_m6"]["roles"]
e.state="windup";B.observe(g,[e]);assert "attack" in entry["field_m6"]["roles"]
g.level_no=1;B.observe(g,[e]);assert set(entry["field_m6"]["regions"])=={0,1}
before=entry["kills"];B.record(g.meta,e,True);assert entry["kills"]==before+1
g.room=room
# Old records do not magically acquire actions or region observations.
legacy={"seen":True,"kills":20,"variants":["Habitual"]}
assert F.available("Archer",legacy)==("idle",)
# Every available sprite clip can be rendered; real assets, bounded cache.
for key in F.AU.GOBLIN:
    for role,clip in F.clips(key).items():
        if clip[0]!="goblin":continue
        sheet=F.SPR.goblin(clip[1],F.AU.GOBLIN[key][1])
        assert (clip[2]+1)*sheet.ch<=sheet.sheet.get_height()
        assert all((i+1)*sheet.cw<=sheet.sheet.get_width() for i in clip[3])
for key in B.INDEX:
    for role,clip in F.clips(key).items():
        for i in range(len(clip[3])):
            im=F.preview(key,role,i);assert im.get_width()>0 and im.get_height()>0
assert F.preview.cache_info().currsize<=256
B.open_menu(g);g.bestiary_sel=next(i for i,d in enumerate(B.DATA) if d[0]=="Archer")
for i,role in enumerate(F.available("Archer",entry)):
    g._m6_clip=i;g.real_t+=.23;g.draw()
    pygame.image.save(g.screen,str(out/("arquer-"+role+".png")))
# Existing list/filter controls still work; Enter cycles observed clips.
g._m6_clip=0;g.inp.pressed_set={"m_ok"};B.update(g)
assert g._m6_clip==1
g.inp.pressed_set={"m_right"};B.update(g)
assert g.bestiary_filter==1 and g._m6_clip==0
g.inp.pressed_set={"m_back"};B.update(g);assert g.mode=="pause"
pygame.quit()
print("M6: observed state and region gates, legacy save compatibility, all source clips, bounded cache, real UI screenshots and controls verified.")
