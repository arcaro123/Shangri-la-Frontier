"""Install the browser pointer adapter without changing game mechanics."""
from pathlib import Path
import sys,shutil
root=Path(sys.argv[2])
if sys.argv[1]=="prepare":
    shutil.copyfile(Path(__file__).with_name("browser_pointer.py"),root/"deepcells/browser_pointer.py")
    path=root/"deepcells/game.py"
    source=path.read_text(encoding="utf-8")
    old="class Input:"
    assert source.count(old)==1
    source=source.replace(old,"from . import browser_pointer\n\n"+old,1)
    old="        elif event.type == pygame.MOUSEBUTTONDOWN:"
    assert source.count(old)==1
    source=source.replace(old,"        elif event.type == pygame.MOUSEBUTTONDOWN and browser_pointer.native_event(event):",1)
    old="        self.inp.clear()\n        for ev in pygame.event.get():"
    assert source.count(old)==1
    source=source.replace(old,"        self.inp.clear()\n        browser_pointer.poll()\n        for ev in pygame.event.get():",1)
    old="        self.inp.poll_pad(self.mode)"
    assert source.count(old)==1
    source=source.replace(old,"        browser_pointer.feed(self.inp)\n"+old,1)
    old="        self.screen = pygame.display.set_mode((W, H), 0 if sys.platform"
    assert source.count(old)==1
    source=source.replace(old,"        browser_pointer.install()\n"+old,1)
    old='pygame.mouse.set_visible(self.mode in PICK_MODES or self.mode in ("tree","bestiary"))'
    assert source.count(old)==1
    source=source.replace(old,'pygame.mouse.set_visible(sys.platform=="emscripten" or self.mode in PICK_MODES or self.mode in ("tree","bestiary"))',1)
    # Native fullscreen must not recreate SDL's canvas in the browser.
    old='        on = not self.opts["fullscreen"]'
    assert source.count(old)==1
    source=source.replace(old,'        if sys.platform=="emscripten":\\n            return\\n'+old,1)
    path.write_text(source,encoding="utf-8")
    print("Pointer adapter integrated into input and menu coordinate paths.")
elif sys.argv[1]=="publish":
    web=root/"build/web"
    shutil.copyfile(Path(__file__).with_name("browser_pointer.js"),web/"browser_pointer.js")
    path=web/"index.html";source=path.read_text(encoding="utf-8")
    assert "</head>" in source
    path.write_text(source.replace("</head>",'<script src="browser_pointer.js"></script>\n</head>',1),encoding="utf-8")
else:raise ValueError(sys.argv[1])
