"""Install M0 after the existing gameplay and ascension patches."""
from pathlib import Path
import ast,shutil,sys
root=Path(sys.argv[1])/"deepcells"
for module in ("enemy_animation_upgrade.py","archer_pose_timing.py"):
    shutil.copyfile(Path(__file__).with_name(module),root/module)
def rep(s,a,b):
    assert s.count(a)==1,(a[:120],s.count(a))
    return s.replace(a,b,1)
def edit(name,fn):
    p=root/(name+".py");s=fn(p.read_text(encoding="utf-8"));ast.parse(s);p.write_text(s,encoding="utf-8")
def px(s):
    s=rep(s,"from . import sprites as SPR","from . import sprites as SPR, enemy_animation_upgrade as AU")
    a=s.index("def animation_tick(e):")
    b=s.index("def frame(",a)
    s=s[:a]+'''def animation_tick(e):
    if type(e).__name__ in SPECIES or type(e).__name__ in AU.LEGACY or type(e).__name__ in AU.GOBLIN:AU.track(e)

def draw_enemy(e,s,cam,name):
    clips=INDEX.get(name,{})
    if not clips:return False
    role,idx=AU.sample(e,name,clips)
    # Preserve authored pose and anchor, do not double-scale the hitbox.
    old=SPR.ANIM[:]
    try:
        SPR.ANIM[:]=[old[0],0,0,1,1]
        draw_frame(s,cam,name,role,idx,AU.facing(e,role),e.cx,e.y+e.h+1,e.h,getattr(e,'alpha',255))
    finally:SPR.ANIM[:]=old
    return True

'''+s[b:]
    return s
def method(s,cls,name,fn):
    a=ast.parse(s);cl=next(n for n in a.body if isinstance(n,ast.ClassDef) and n.name==cls)
    n=next(n for n in cl.body if isinstance(n,ast.FunctionDef) and n.name==name)
    lines=s.splitlines(keepends=True)
    return "".join(lines[:n.lineno-1])+fn("".join(lines[n.lineno-1:n.end_lineno])).rstrip()+"\n"+"".join(lines[n.end_lineno:])
def entities(s):
    s=rep(s,"from .pixel_enemies import draw_enemy","from . import enemy_animation_upgrade as AU\nfrom .pixel_enemies import draw_enemy")
    s=rep(s,'            if prev_state == "windup" and self.state == "idle" and type(self).__name__ in ("Archer", "Mage"):\n                self._pixel_release_until = self.t + .30\n',"")
    # Successful release only, including DarkElf via inherited Archer.ai.
    s=rep(s,"                self._pixel_release_until=self.t+.34","                AU.fired(self)")
    s=method(s,"Mage","ai",lambda m:rep(m,'                self.state, self.cool = "idle", 2.4','                AU.fired(self)\n                self.state, self.cool = "idle", 2.4'))
    s=method(s,"Imp","ai",lambda m:rep(m,'                self.state, self.cool = "idle", 2.0','                AU.fired(self)\n                self.state, self.cool = "idle", 2.0'))
    # Retain exact original species art, the old AI, and health bars.
    for cls in ("Walker","Charger"):
        s=method(s,cls,"draw",lambda m:"    def draw(self, s, cam):\n        AU.draw_goblin(self,s,cam)\n        self.hp_bar(s,cam)\n")
    for cls in ("Orc","Lizard","Wolf","Myconid","Eye","Imp","Ghost","DarkElf"):
        s=method(s,cls,"draw",lambda m:"    def draw(self, s, cam):\n        AU.draw_legacy(self,s,cam)\n        self.hp_bar(s,cam)\n")
    return s
def game(s):
    s=rep(s,"        elif e.corpse:\n            self.corpses.append(Corpse(e.corpse[0], e.corpse[1], e.cx, e.y + e.h + 1, e.face))","        elif species in AU.LEGACY:\n            self.corpses.append(AU.LegacyDefeat(e))\n        elif e.corpse:\n            self.corpses.append(Corpse(e.corpse[0], e.corpse[1], e.cx, e.y + e.h + 1, e.face))")
    s=rep(s,"from .pixel_enemies import PixelDeath","from . import enemy_animation_upgrade as AU\nfrom .pixel_enemies import PixelDeath")
    return s
edit("pixel_enemies",px);edit("entities",entities);edit("game",game)
print("M0 installed: 10 authored sprite sets, eight legacy species, actual ranged release, recovery, revival and defeat.")
