"""Verify the generated Pygbag archive contains the actual patched game."""
from pathlib import Path
import zipfile
import sys
game=Path(sys.argv[1])
web=game/"build/web"
apks=list(web.rglob("*.apk"))
assert apks,"No game archive"
targets=["deepcells/enemy_motion.py","deepcells/pixel_enemies.py","deepcells/game.py","deepcells/browser_pointer.py","main.py","deepcells/browser_audio.py","deepcells/entities.py","assets/audio/roll.ogg","assets/native_audio_lengths.json","deepcells/map_art.py","deepcells/sound.py","deepcells/sprites.py",
         "assets/props.png","assets/sanctuary/chronicle.png","assets/sanctuary/settings.png","assets/sanctuary/altar.png"]
targets += ["deepcells/ascension.py","deepcells/progression.py","deepcells/tree_ui.py"]
# Verify the pre-bootstrap loading screen and syntax, not just asset presence.
import re, subprocess
from PIL import Image
html=(web/"index.html").read_text(encoding="utf-8")
assert (web/"loading-menu.png").is_file() and (web/"loading-goblin.png").is_file()
assert Image.open(web/"loading-menu.png").size==(960,540)
assert (web/"loading-menu.png").stat().st_size<350000
assert "Preparant l’expedició" in html and "Shangri-La Frontier" in html
assert html.index('id="dc-loading"')<html.index('window.dcLoading.mount();')
bridge=re.search(r'<script id="dc-loading-bridge">([\s\S]*?)</script>',html).group(1)
subprocess.run(["node","--check"],input=bridge,text=True,check=True)
assert "platform.window.dcLoading.ready()" in (game/"main.py").read_text(encoding="utf-8")
assert "platform.window.dcLoading.stage" in (game/"main.py").read_text(encoding="utf-8")
targets += [str(p.relative_to(game)) for p in (game/"assets/pixel/ascension").glob("*.png")]
targets += [str(p.relative_to(game)) for p in (game/"assets").glob("door_*.png")]
targets += [str(p.relative_to(game)) for p in (game/"assets").glob("chest_*.png")]
for apk in apks:
    with zipfile.ZipFile(apk) as z:
        names=z.namelist()
        if not any(n.endswith("deepcells/map_art.py") for n in names):continue
        for target in targets:
            matches=[n for n in names if n==target or n.endswith("/"+target)]
            assert matches,(apk,target,"missing from archive")
            assert any(z.read(n)==(game/target).read_bytes() for n in matches),(apk,target,"different from patched source")
        print("Verified",len(targets),"patched sources and sprites inside",apk)
        break
else:raise AssertionError("Game archive did not contain map module")
