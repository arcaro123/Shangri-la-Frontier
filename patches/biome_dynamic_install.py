"""Install the biome cycle before movement and after the scenery pass."""
from pathlib import Path
import ast,shutil,sys
root=Path(sys.argv[1])/"deepcells"
shutil.copyfile(Path(__file__).with_name("biome_dynamic.py"),root/"biome_dynamic.py")
def rep(s,a,b):
    assert s.count(a)==1,(a[:120],s.count(a))
    return s.replace(a,b,1)
def edit(name,fn):
    p=root/(name+".py");s=fn(p.read_text(encoding="utf-8"));ast.parse(s);p.write_text(s,encoding="utf-8")
def game(s):
    s=rep(s,"        lift_polish.controls(self)\n        p.update(dt, inp, self)","        lift_polish.controls(self)\n        from . import biome_dynamic\n        biome_dynamic.tick(self,dt)\n        p.update(dt, inp, self)")
    s=rep(s,"        biome_living.anchored(self,cam)","        biome_living.anchored(self,cam)\n        from . import biome_dynamic\n        biome_dynamic.draw(self,cam)")
    return s
edit("game",game)
# Modify the horizontal displacement only, and only for the player instance.
# The shared swept collision algorithm remains identical.
edit("entities",lambda s:rep(s,"            dx=self.vx*step","            dx=self.vx*step*getattr(self,'_biome_move_factor',1.)"))
print("Dynamic biome zones installed; main routes and boss arenas preserved.")
