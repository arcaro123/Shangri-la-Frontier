import os
os.environ["SDL_VIDEODRIVER"]="dummy"
os.environ["SDL_AUDIODRIVER"]="dummy"
import pygame
from pathlib import Path
from types import SimpleNamespace
pygame.init();pygame.display.set_mode((960,540))
from deepcells import release_polish as RP,longquest,relics
from deepcells.game import Game
assert RP.translate("OPCIONS","en")=="OPTIONS"
assert RP.translate("OPCIONS","es")=="OPCIONES"
assert RP.translate("OPCIONS","ca")=="OPCIONS"
g=SimpleNamespace(opts={"keybinds":{}},save_settings=lambda:None)
assert RP.bind(g,"jump",pygame.K_b)
assert RP.KEYS["jump"]==[pygame.K_b]
assert not RP.bind(g,"dash",pygame.K_b)
RP.install_keys({})
assert RP.KEYS["jump"]==RP.DEFAULT_KEYS["jump"]
assert longquest.TRIALS[2][1]==1.30
meta={"relics":{"owned":["merchant","traveler"],"equipped":["merchant","traveler"]}}
assert relics.pair(meta,"merchant","traveler")
old=pygame.display.set_mode
pygame.display.set_mode=lambda size,flags=0,*a,**kw:old(size,0)
game=Game();pygame.display.set_mode=old
out=Path("release-preview");out.mkdir(exist_ok=True)
game.draw();pygame.image.save(game.screen,str(out/"title.png"))
game.load_level(0);game.mode="pause";game.menu_sel=0
original=list(__import__("deepcells.game",fromlist=["MENU_ITEMS"]).MENU_ITEMS["pause"])
assert len(original)==10,original
assert len(game.menu_items())==5
assert game.menu_items()[2][1]=="pause_archive"
assert game.item_enabled("pause_archive")
game.draw();pygame.image.save(game.screen,str(out/"pause.png"))
game.do_menu("pause_archive")
assert len(game.menu_items())==8
assert [v[1] for v in game.menu_items()[:6]]==[v[1] for v in original[2:8]]
assert [v[1] for v in game.menu_items()[-2:]]==["vortex_route_map","pause_archive_back"]
rects=game.menu_rects(len(game.menu_items()))
assert all(a[1]+a[3]<=b[1] for a,b in zip(rects,rects[1:]))
assert rects[-1][1]+rects[-1][3]<=540
game.draw();pygame.image.save(game.screen,str(out/"pause_archive.png"))
game.do_menu("pause_archive_back")
assert len(game.menu_items())==5
game.mode="title"
RP.open_settings(game);game.draw()
pygame.image.save(game.screen,str(out/"settings.png"))
game.mode="armory";game.draw_armory()
pygame.image.save(game.screen,str(out/"armory.png"))
game.load_level(0);game.mode="win";game.draw_win()
pygame.image.save(game.screen,str(out/"epilogue.png"))
game.mode="dead";game.dead_t=2.;RP.death(game)
pygame.image.save(game.screen,str(out/"results.png"))
pygame.quit()
print("Release polish checks: settings, localization, key remapping, relic synergy and real UI rendering passed.")
