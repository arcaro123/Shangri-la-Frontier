"""Install Vortex phase one after the approved roster, retaining save keys."""
import ast
from pathlib import Path
import re
import shutil
import sys
import tokenize
from io import StringIO

root = Path(sys.argv[1]) / "deepcells"
shutil.copyfile(Path(__file__).with_name("vortex_motion.py"), root / "vortex_motion.py")
def rep(s, a, b):
    assert s.count(a) == 1, (a, s.count(a))
    return s.replace(a, b, 1)

p = root / "game.py"
s = p.read_text(encoding="utf-8")
s = rep(s, "        CF.input_scope(self)", "        CF.input_scope(self)\n        VF.cancel_if_inactive(self)")
s = rep(s, "        CF.consume(self)", "        CF.consume(self)\n        VF.before(self)")
s += "\n\nfrom . import vortex_motion as VF\nGame.update_play = VF.wrap(Game.update_play)\n"
ast.parse(s)
p.write_text(s, encoding="utf-8")
# Only human-facing exact brand literals in the UI. Never rename modules,
# files, persistence identifiers, URL paths, asset paths or save keys.
old = re.compile(r"^(?:shangri[- ]la frontier|deep cells)$", re.I)
changed = []
for p in root.glob("*.py"):
    if p.stem not in ("game", "settings", "ui", "ui_polish", "interface_theme", "story", "tree_ui"):
        continue
    s = p.read_text(encoding="utf-8")
    tokens = []
    count = 0
    for t in tokenize.generate_tokens(StringIO(s).readline):
        if t.type == tokenize.STRING:
            try: value = ast.literal_eval(t.string)
            except (ValueError, SyntaxError): value = None
            if isinstance(value, str) and old.fullmatch(value.strip()):
                t = t._replace(string=repr("VORTEX"))
                count += 1
        tokens.append(t)
    if count:
        s = tokenize.untokenize(tokens)
        ast.parse(s)
        p.write_text(s, encoding="utf-8")
        changed.append((p.name, count))
print("VORTEX phase one: display brand literals", changed)
print("VORTEX phase one: single-use landing buffer installed.")
