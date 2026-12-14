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
s += "\nfrom . import vortex_motion as VF\n"
ast.parse(s)
p.write_text(s, encoding="utf-8")
p=root/"entities.py"
s=p.read_text(encoding="utf-8")
tree=ast.parse(s)
cl=next(n for n in tree.body if isinstance(n,ast.ClassDef) and n.name=="Player")
node=next(n for n in cl.body if isinstance(n,ast.FunctionDef) and n.name=="update")
lines=s.splitlines(keepends=True)
m="".join(lines[node.lineno-1:node.end_lineno])
m=rep(m,"self.jbuf = 0.12","self.jbuf = VMOTION.JUMP_BUFFER")
m=rep(m,"self.coyote = 0.1","self.coyote = VMOTION.COYOTE")
m=rep(m,"acc = 3200 if self.on_ground else 2200","acc = VMOTION.acceleration(self.on_ground,dirx)")
m=rep(m,"if self.on_ground and getattr(room,'id',-1)>=0 and getattr(room,'id',-1)<8:", "if self.on_ground and VMOTION.biome_room(room):")
m=rep(m,'        if inp.pressed("jump"):\n            self.jbuf = VMOTION.JUMP_BUFFER','        if inp.held("down"):\n            self.jbuf = 0.\n        elif inp.pressed("jump"):\n            self.jbuf = VMOTION.JUMP_BUFFER')
m=rep(m,"            self.roll_t = 0.34","            self.jbuf = 0.\n            self.roll_t = 0.34")
m=rep(m,'        if (inp.pressed("dash") and (self.on_ground or self.air_roll)', '        dash_requested=VMOTION.dash_tick(self,inp,room,dt)\n        if (dash_requested and (self.on_ground or self.air_roll)')
m=rep(m,"            self.roll_t = 0.34","            VMOTION.take_dash(self)\n            self.roll_t = 0.34")
m=rep(m,'            slot = self.abuf_slot if self.abuf>0 else (0 if inp.held("attack") else (1 if inp.held("attack2") else None))','            slot = VMOTION.attack_slot(self,inp)')
m=rep(m,"        dirx = inp.axis()","        dirx = inp.axis()\n        VMOTION.slam_tick(self,inp,room,dt)")
m=rep(m,'        if inp.held("down"):\n            self.jbuf = 0.','        if VMOTION.slam_active(self) or inp.held("down"):\n            self.jbuf = 0.')
m=rep(m,'        if inp.pressed("attack"):', '        if not VMOTION.slam_active(self) and inp.pressed("attack"):')
m=rep(m,'        elif inp.pressed("attack2"):', '        elif not VMOTION.slam_active(self) and inp.pressed("attack2"):')
m=rep(m,"        if self.atk is None and self.stun <= 0 and self.roll_t <= 0 and not healing and self.fizzle <= 0:", "        if not VMOTION.slam_blocking(self) and self.atk is None and self.stun <= 0 and self.roll_t <= 0 and not healing and self.fizzle <= 0:")
m=rep(m,'        was_air = not self.on_ground','        VMOTION.slam_velocity(self,MAX_FALL)\n        was_air = not self.on_ground')
m=rep(m,'        self.move(dt, room, drop=inp.held("down"))','        self.move(dt, room, drop=inp.held("down") and not VMOTION.slam_active(self))')
m=rep(m,'            g.sfx.play("land")','            VMOTION.slam_land(self,g)\n            g.sfx.play("land")')
s="".join(lines[:node.lineno-1])+m+"".join(lines[node.end_lineno:])
s+="\nfrom . import vortex_motion as VMOTION\nPlayer.update_attack=VMOTION.attack_substeps(Player.update_attack)\n"
ast.parse(s);p.write_text(s,encoding="utf-8")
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
print("VORTEX: native jump, acceleration, dash buffer and bounded attack updates installed.")
